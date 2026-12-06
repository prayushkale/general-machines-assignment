// Browser side of /api/ai/parse (PK-71). Sends one line of text; the Worker asks Claude which
// Plot card settings it names. The reply is checked again here, and every failure is a sentence.
import * as v from "valibot";
import { DescribedSettings } from "../../worker/describeSchema.ts";

const ENDPOINT = "/api/ai/parse";

export type DescribeResult =
  { ok: true; settings: DescribedSettings } | { ok: false; error: string };
export type Describe = (text: string, signal?: AbortSignal) => Promise<DescribeResult>;
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const FAILED = "Claude did not answer. Try again in a moment.";
const Reply = v.object({ settings: DescribedSettings });

export async function describeAi(
  text: string,
  signal?: AbortSignal,
  fetchFn: Fetch = fetch,
): Promise<DescribeResult> {
  try {
    const res = await fetchFn(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
      ...(signal && { signal }),
    });
    if (res.status === 429) {
      return { ok: false, error: "Too many requests: wait a minute and try again." };
    }
    const body = (await res.json()) as unknown;
    if (res.ok) {
      const parsed = v.safeParse(Reply, body);
      return parsed.success
        ? { ok: true, settings: parsed.output.settings }
        : { ok: false, error: FAILED };
    }
    const error = (body as { error?: unknown } | null)?.error;
    return { ok: false, error: typeof error === "string" ? error : FAILED };
  } catch (e) {
    if (!signal?.aborted) console.warn("Describe it in words: request failed", e);
    return { ok: false, error: FAILED };
  }
}
