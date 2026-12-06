// PK-71 AC1/AC2: the /api/ai/parse Worker route. Claude is replaced by a stand-in; no network.
import { describe, expect, it, vi } from "vitest";
import { handle, type AskClaude, type DescribeClaude, type Env } from "./ai.ts";
import { DESCRIBE_MODEL, buildDescribeRequest, readSettings } from "./claude.ts";
import { DESCRIBE_JSON_SCHEMA, MAX_DESCRIBE_CHARS } from "./describeSchema.ts";

function env(over: Partial<Env> = {}): Env {
  return {
    ANTHROPIC_API_KEY: "test-key",
    AI_RATE_LIMITER: { limit: vi.fn(() => Promise.resolve({ success: true })) },
    AI_GLOBAL_LIMITER: { limit: vi.fn(() => Promise.resolve({ success: true })) },
    ASSETS: { fetch: vi.fn(() => Promise.resolve(new Response("asset", { status: 404 }))) },
    ...over,
  };
}

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://bb.example/api/ai/parse", {
    method: "POST",
    headers: { "content-type": "application/json", "CF-Connecting-IP": "203.0.113.7", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const ask: AskClaude = vi.fn(() => Promise.resolve("unused"));
const HOTEL = { buildingType: "hotel-retail", roadWidthM: 12, nearStation: true };
const okDescribe: DescribeClaude = vi.fn(() => Promise.resolve(HOTEL));

describe("POST /api/ai/parse (AC1)", () => {
  it("returns the settings Claude read from the text", async () => {
    const d = vi.fn(() => Promise.resolve(HOTEL));
    const res = await handle(post({ text: "  hotel on a 12 m soi near BTS  " }), env(), ask, d);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ settings: HOTEL });
    expect(d).toHaveBeenCalledWith("test-key", "hotel on a 12 m soi near BTS");
  });

  it("validates Claude's reply with valibot: case is forgiven, anything else is a 502", async () => {
    const shouty = vi.fn(() =>
      Promise.resolve({ buildingType: "Hotel-Retail", roadWidthM: null, nearStation: null }),
    );
    const res = await handle(post({ text: "a hotel" }), env(), ask, shouty);
    expect(await res.json()).toEqual({
      settings: { buildingType: "hotel-retail", roadWidthM: null, nearStation: null },
    });

    for (const bad of [
      { buildingType: "castle", roadWidthM: null, nearStation: null },
      { buildingType: null, roadWidthM: 12.5, nearStation: null },
      { buildingType: null, roadWidthM: 0, nearStation: null },
      { buildingType: null, roadWidthM: null, nearStation: "yes" },
      { buildingType: null, roadWidthM: null, nearStation: null, plot: [[0, 0]] },
      "not an object",
    ]) {
      const r = await handle(post({ text: "x" }), env(), ask, () => Promise.resolve(bad));
      expect(r.status, JSON.stringify(bad)).toBe(502);
    }
  });

  it("hides behind the key and the same guards as /api/ai (AC2)", async () => {
    const e = env();
    delete e.ANTHROPIC_API_KEY;
    expect((await handle(post({ text: "hotel" }), e, ask, okDescribe)).status).toBe(503);
    const plain = new Request("https://bb.example/api/ai/parse", { method: "POST", body: "{}" });
    expect((await handle(plain, env(), ask, okDescribe)).status).toBe(415);
    const foreign = post({ text: "hotel" }, { origin: "https://evil.example" });
    expect((await handle(foreign, env(), ask, okDescribe)).status).toBe(403);
    const get = new Request("https://bb.example/api/ai/parse");
    expect((await handle(get, env(), ask, okDescribe)).status).toBe(405);
  });

  it("is rate limited with /api/ai", async () => {
    const limited = env({
      AI_RATE_LIMITER: { limit: vi.fn(() => Promise.resolve({ success: false })) },
    });
    const res = await handle(post({ text: "hotel" }), limited, ask, okDescribe);
    expect(res.status).toBe(429);
  });

  it("rejects empty, too long and non-text input without calling Claude", async () => {
    const d = vi.fn(() => Promise.resolve(HOTEL));
    for (const body of [
      { text: "  " },
      { text: "x".repeat(MAX_DESCRIBE_CHARS + 1) },
      { text: 12 },
      {},
      "nope",
    ]) {
      const res = await handle(post(body), env(), ask, d);
      expect(res.status, JSON.stringify(body)).toBeGreaterThanOrEqual(400);
      expect(res.status).toBeLessThan(500);
    }
    expect(d).not.toHaveBeenCalled();
  });

  it("turns a failed Claude call into a plain 502 sentence", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await handle(post({ text: "hotel" }), env(), ask, () =>
      Promise.reject(new Error("boom")),
    );
    expect(res.status).toBe(502);
    expect(((await res.json()) as { error: string }).error).toMatch(/try again/i);
    spy.mockRestore();
  });
});

describe("body size caps (Stage 9 security review)", () => {
  const chunked = (url: string, bytes: number) =>
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json", "CF-Connecting-IP": "203.0.113.7" },
      body: new ReadableStream({
        start(c) {
          c.enqueue(new TextEncoder().encode(`{"text":"${"x".repeat(bytes)}"}`));
          c.close();
        },
      }),
      duplex: "half",
    } as RequestInit);

  it("caps a chunked body with no Content-Length on both routes", async () => {
    const d = vi.fn(() => Promise.resolve(HOTEL));
    const a = vi.fn(() => Promise.resolve("x"));
    const parse = await handle(chunked("https://bb.example/api/ai/parse", 5_000), env(), a, d);
    expect(parse.status).toBe(413);
    const asking = await handle(chunked("https://bb.example/api/ai", 200_000), env(), a, d);
    expect(asking.status).toBe(413);
    expect(d).not.toHaveBeenCalled();
    expect(a).not.toHaveBeenCalled();
  });

  it("caps /api/ai/parse's declared Content-Length at its own small limit", async () => {
    const res = await handle(post({ text: "hotel" }, { "content-length": "5000" }), env(), ask);
    expect(res.status).toBe(413);
  });

  it("trims before the length check, and says POST (with Allow) on a GET", async () => {
    const d = vi.fn(() => Promise.resolve(HOTEL));
    const padded = `  ${"x".repeat(MAX_DESCRIBE_CHARS)}  `;
    expect((await handle(post({ text: padded }), env(), ask, d)).status).toBe(200);
    const get = await handle(new Request("https://bb.example/api/ai/parse"), env(), ask, d);
    expect(get.headers.get("allow")).toBe("POST");
    expect(((await get.json()) as { error: string }).error).toBe("Use POST.");
  });
});

describe("the Claude request for /api/ai/parse", () => {
  it("uses Haiku 5.5 with the settings JSON schema as structured output", () => {
    const req = buildDescribeRequest("hotel on a 12 m soi near BTS");
    expect(DESCRIBE_MODEL).toBe("claude-haiku-5-5");
    expect(req.model).toBe("claude-haiku-5-5");
    expect(req.output_config.format).toEqual({ type: "json_schema", schema: DESCRIBE_JSON_SCHEMA });
    expect(req.max_tokens).toBeLessThanOrEqual(1024);
    expect(JSON.stringify(req.messages)).toContain("hotel on a 12 m soi near BTS");
  });

  it("reads the JSON text; a refusal or a cut-off reply reads as nothing set", () => {
    const text = JSON.stringify(HOTEL);
    expect(readSettings({ stop_reason: "end_turn", content: [{ type: "text", text }] })).toEqual(
      HOTEL,
    );
    const none = { buildingType: null, roadWidthM: null, nearStation: null };
    expect(readSettings({ stop_reason: "refusal", content: [] })).toEqual(none);
    expect(
      readSettings({ stop_reason: "max_tokens", content: [{ type: "text", text: '{"buil' }] }),
    ).toEqual(none);
    // Broken JSON on a normal stop throws, which the route turns into a plain 502.
    expect(() =>
      readSettings({ stop_reason: "end_turn", content: [{ type: "text", text: "{nope" }] }),
    ).toThrow(SyntaxError);
  });
});
