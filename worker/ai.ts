// /api/ai (PK-70, ADR-006). GET says whether asking is available (the key is set); POST answers
// one question about the current plot. The key stays here, never in the browser.

export const MAX_QUESTION_CHARS = 500;
/** One plot's question + facts is about 10 kB; anything far bigger is not from our app. */
export const MAX_BODY_CHARS = 20_000;
/** The keys `buildFacts` (src/ui/aiFacts.ts) sends, exactly: anything else is not plot facts. */
const FACT_KEYS = ["designs", "envelope", "limits", "notices", "plot", "zone"];

interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  ANTHROPIC_API_KEY?: string;
  /** Workers Rate Limiting: 10 requests a minute per visitor (wrangler.jsonc). */
  AI_RATE_LIMITER: RateLimit;
  /** Workers Rate Limiting: a site-wide cap, whatever the visitor (wrangler.jsonc). */
  AI_GLOBAL_LIMITER: RateLimit;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export type AskClaude = (apiKey: string, facts: object, question: string) => Promise<string>;

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });

/** The rate-limit key: the IPv4 address, or the /64 of an IPv6 one (a connection usually owns a
 * whole /64, so keying by full address would let it rotate through endless fresh buckets). */
export function visitorKey(ip: string | null): string {
  if (!ip) return "unknown";
  if (!ip.includes(":")) return ip;
  const [head = "", tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups =
    tail === undefined
      ? left
      : [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}

/** A browser page on another site may not use the endpoint (curl sends no Origin at all). */
function foreignOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== new URL(request.url).host;
  } catch {
    return true;
  }
}

type Parsed = { question: string; facts: object } | { error: string; status: number };

async function parse(request: Request): Promise<Parsed> {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) return { error: "The request is too large.", status: 413 };
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { error: "The request is not JSON.", status: 400 };
  }
  if (typeof body !== "object" || body === null) {
    return { error: "The request is not an object.", status: 400 };
  }
  const { question, facts } = body as { question?: unknown; facts?: unknown };
  if (typeof question !== "string" || question.trim() === "") {
    return { error: "Ask a question.", status: 400 };
  }
  if (question.length > MAX_QUESTION_CHARS) {
    return { error: "The question is too long.", status: 400 };
  }
  if (
    typeof facts !== "object" ||
    facts === null ||
    Array.isArray(facts) ||
    Object.keys(facts).sort().join() !== FACT_KEYS.join()
  ) {
    return { error: "The plot facts are missing.", status: 400 };
  }
  return { question: question.trim(), facts };
}

export async function handle(request: Request, env: Env, ask: AskClaude): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname !== "/api/ai") return env.ASSETS.fetch(request);

  const key = env.ANTHROPIC_API_KEY;
  if (request.method === "GET") return json({ enabled: Boolean(key) });
  if (request.method !== "POST") return json({ error: "Use GET or POST." }, 405);
  if (!key) return json({ error: "Asking is not set up on this site." }, 503);

  // Cheap header checks first. A JSON content type means another site's page needs a CORS
  // preflight, which this route never grants.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return json({ error: "Send JSON." }, 415);
  }
  if (foreignOrigin(request)) return json({ error: "Not from this site." }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_CHARS) {
    return json({ error: "The request is too large." }, 413);
  }

  const visitor = visitorKey(request.headers.get("CF-Connecting-IP"));
  const perVisitor = await env.AI_RATE_LIMITER.limit({ key: visitor });
  const siteWide = perVisitor.success && (await env.AI_GLOBAL_LIMITER.limit({ key: "global" }));
  if (!perVisitor.success || !siteWide || !siteWide.success) {
    return json({ error: "Too many questions: wait a minute and try again." }, 429);
  }

  const parsed = await parse(request);
  if ("error" in parsed) return json({ error: parsed.error }, parsed.status);

  try {
    return json({ answer: await ask(key, parsed.facts, parsed.question) });
  } catch (e) {
    // Logged for `wrangler tail` (name and HTTP status only); the visitor gets a plain sentence.
    const status = (e as { status?: unknown } | null)?.status;
    console.error("Claude call failed", e instanceof Error ? e.name : typeof e, status ?? "");
    return json({ error: "Claude did not answer. Try again in a moment." }, 502);
  }
}
