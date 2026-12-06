// /api/ai (PK-70, ADR-006). GET says whether asking is available (the key is set); POST answers
// one question about the current plot. POST /api/ai/parse (PK-71) reads a one-line description
// into Plot card settings. The key stays here, never in the browser.
import * as v from "valibot";
import { describeClaude } from "./claude.ts";
import { DescribedSettings, MAX_DESCRIBE_CHARS } from "./describeSchema.ts";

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
/** Claude's structured reply for one description, not yet checked: `handle` validates it. */
export type DescribeClaude = (apiKey: string, text: string) => Promise<unknown>;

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

type Failed = { error: string; status: number };

/** A JSON body of { text } at MAX_DESCRIBE_CHARS (up to 4 UTF-8 bytes each) plus its wrapper. */
const DESCRIBE_BODY_BYTES = MAX_DESCRIBE_CHARS * 4 + 64;
const TOO_LARGE: Failed = { error: "The request is too large.", status: 413 };

/** The body as text, read as a stream and abandoned past `maxBytes`: a chunked body has no
 * Content-Length, so the header check alone cannot bound what `request.text()` would buffer. */
export async function readCapped(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(all);
}
type Parsed = { question: string; facts: object } | Failed;

async function parse(request: Request): Promise<Parsed> {
  // Bytes, not characters: Thai clause labels take 3 bytes each, so allow up to 4 per character.
  const text = await readCapped(request, MAX_BODY_CHARS * 4);
  if (text === null || text.length > MAX_BODY_CHARS) return TOO_LARGE;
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

/** Read a description body: { text } with 1..MAX_DESCRIBE_CHARS characters. */
async function parseDescription(request: Request): Promise<{ text: string } | Failed> {
  const raw = await readCapped(request, DESCRIBE_BODY_BYTES);
  if (raw === null) return TOO_LARGE;
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { error: "The request is not JSON.", status: 400 };
  }
  const given = (body as { text?: unknown } | null)?.text;
  const text = typeof given === "string" ? given.trim() : "";
  if (text === "") return { error: "Describe the building first.", status: 400 };
  if (text.length > MAX_DESCRIBE_CHARS) return { error: "That is too long.", status: 400 };
  return { text };
}

/** The checks both POST routes share, cheapest first; a Response means stop with it, a string
 * is the key. `maxBytes` caps the declared Content-Length; the read itself is capped again. */
async function guard(
  request: Request,
  env: Env,
  allow: "GET, POST" | "POST",
  maxBytes: number,
): Promise<Response | string> {
  const key = env.ANTHROPIC_API_KEY;
  if (request.method !== "POST") {
    const res = json({ error: `Use ${allow.replace(", ", " or ")}.` }, 405);
    res.headers.set("allow", allow);
    return res;
  }
  if (!key) return json({ error: "Asking is not set up on this site." }, 503);

  // A JSON content type means another site's page needs a CORS preflight, which these routes
  // never grant.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return json({ error: "Send JSON." }, 415);
  }
  if (foreignOrigin(request)) return json({ error: "Not from this site." }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) {
    return json({ error: TOO_LARGE.error }, 413);
  }

  const visitor = visitorKey(request.headers.get("CF-Connecting-IP"));
  const perVisitor = await env.AI_RATE_LIMITER.limit({ key: visitor });
  const siteWide = perVisitor.success && (await env.AI_GLOBAL_LIMITER.limit({ key: "global" }));
  if (!perVisitor.success || !siteWide || !siteWide.success) {
    return json({ error: "Too many requests: wait a minute and try again." }, 429);
  }
  return key;
}

/** Logged for `wrangler tail` (name and HTTP status only); the visitor gets a plain sentence. */
function claudeFailed(e: unknown): Response {
  const status = (e as { status?: unknown } | null)?.status;
  console.error("Claude call failed", e instanceof Error ? e.name : typeof e, status ?? "");
  return json({ error: "Claude did not answer. Try again in a moment." }, 502);
}

export async function handle(
  request: Request,
  env: Env,
  ask: AskClaude,
  describe: DescribeClaude = describeClaude,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === "/api/ai/parse") {
    const key = await guard(request, env, "POST", DESCRIBE_BODY_BYTES);
    if (typeof key !== "string") return key;
    const parsed = await parseDescription(request);
    if ("error" in parsed) return json({ error: parsed.error }, parsed.status);
    let reply: unknown;
    try {
      reply = await describe(key, parsed.text);
    } catch (e) {
      return claudeFailed(e);
    }
    const settings = v.safeParse(DescribedSettings, reply);
    if (!settings.success) {
      // The issue's kind and path only: its message quotes the value, which may echo the visitor.
      const issue = settings.issues[0];
      const path = issue.path?.map((p) => String(p.key)).join(".") ?? "";
      console.error("Claude settings failed validation", issue.type, path);
      return json({ error: "Claude's reply could not be read. Try rewording it." }, 502);
    }
    return json({ settings: settings.output });
  }
  if (pathname !== "/api/ai") return env.ASSETS.fetch(request);

  if (request.method === "GET") return json({ enabled: Boolean(env.ANTHROPIC_API_KEY) });
  const key = await guard(request, env, "GET, POST", MAX_BODY_CHARS);
  if (typeof key !== "string") return key;

  const parsed = await parse(request);
  if ("error" in parsed) return json({ error: parsed.error }, parsed.status);

  try {
    return json({ answer: await ask(key, parsed.facts, parsed.question) });
  } catch (e) {
    return claudeFailed(e);
  }
}
