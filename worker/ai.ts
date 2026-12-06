// /api/ai (PK-70, ADR-006). GET says whether asking is available (the key is set); POST answers
// one question about the current plot. The key stays here, never in the browser.

export const MAX_QUESTION_CHARS = 500;
/** The facts JSON for one plot is about 5 kB; anything far bigger is not from our app. */
export const MAX_FACTS_CHARS = 16_000;

export interface Env {
  ANTHROPIC_API_KEY?: string;
  /** Workers Rate Limiting binding: 10 requests a minute per visitor (wrangler.jsonc). */
  AI_RATE_LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export type AskClaude = (apiKey: string, facts: object, question: string) => Promise<string>;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

type Parsed = { question: string; facts: object } | { error: string };

async function parse(request: Request): Promise<Parsed> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { error: "The request is not JSON." };
  }
  if (typeof body !== "object" || body === null) return { error: "The request is not an object." };
  const { question, facts } = body as { question?: unknown; facts?: unknown };
  if (typeof question !== "string" || question.trim() === "") return { error: "Ask a question." };
  if (question.length > MAX_QUESTION_CHARS) return { error: "The question is too long." };
  if (typeof facts !== "object" || facts === null || Array.isArray(facts)) {
    return { error: "The plot facts are missing." };
  }
  if (JSON.stringify(facts).length > MAX_FACTS_CHARS)
    return { error: "The plot facts are too large." };
  return { question: question.trim(), facts };
}

export async function handle(request: Request, env: Env, ask: AskClaude): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname !== "/api/ai") return env.ASSETS.fetch(request);

  const key = env.ANTHROPIC_API_KEY;
  if (request.method === "GET") return json({ enabled: Boolean(key) });
  if (request.method !== "POST") return json({ error: "Use GET or POST." }, 405);
  if (!key) return json({ error: "Asking is not set up on this site." }, 503);

  const visitor = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { success } = await env.AI_RATE_LIMITER.limit({ key: visitor });
  if (!success) return json({ error: "Too many questions: wait a minute and try again." }, 429);

  const parsed = await parse(request);
  if ("error" in parsed) return json({ error: parsed.error }, 400);

  try {
    return json({ answer: await ask(key, parsed.facts, parsed.question) });
  } catch (e) {
    // Logged for `wrangler tail`; the visitor gets a plain sentence, never upstream detail.
    console.error("Claude call failed", e instanceof Error ? e.name : typeof e);
    return json({ error: "Claude did not answer. Try again in a moment." }, 502);
  }
}
