// Browser side of /api/ai (PK-70). The Worker holds the Claude key; this only sends the question
// and the plot facts, and turns every failure into a sentence the drawer can show.
import type { AiFacts } from "./aiFacts.ts";

const ENDPOINT = "/api/ai";

export type AskResult = { ok: true; answer: string } | { ok: false; error: string };
export type Ask = (question: string, facts: AiFacts, signal?: AbortSignal) => Promise<AskResult>;
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** True only when the Worker answers { enabled: true }. The plain Vite dev server has no Worker:
 * its HTML or 404 reads as "off", so the button stays hidden. */
export async function aiEnabled(fetchFn: Fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchFn(ENDPOINT, { headers: { accept: "application/json" } });
    if (!res.ok) return false;
    const body = (await res.json()) as { enabled?: unknown };
    return body.enabled === true;
  } catch {
    return false;
  }
}

const FAILED = "Claude did not answer. Try again in a moment.";

export async function askAi(
  question: string,
  facts: AiFacts,
  signal?: AbortSignal,
  fetchFn: Fetch = fetch,
): Promise<AskResult> {
  try {
    const res = await fetchFn(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, facts }),
      ...(signal && { signal }),
    });
    if (res.status === 429) {
      return { ok: false, error: "Too many questions: wait a minute and try again." };
    }
    const body = (await res.json()) as { answer?: unknown; error?: unknown };
    if (res.ok && typeof body.answer === "string") return { ok: true, answer: body.answer };
    return { ok: false, error: typeof body.error === "string" ? body.error : FAILED };
  } catch (e) {
    if (!signal?.aborted) console.warn("Ask about this plot: request failed", e);
    return { ok: false, error: FAILED };
  }
}
