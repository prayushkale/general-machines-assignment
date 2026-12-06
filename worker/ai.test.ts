// PK-70 AC1/AC3: the /api/ai Worker route. Claude is replaced by a stand-in; no network.
import { describe, expect, it, vi } from "vitest";
import {
  MAX_BODY_CHARS,
  MAX_QUESTION_CHARS,
  handle,
  visitorKey,
  type AskClaude,
  type Env,
} from "./ai.ts";
import { MAX_TOKENS, MODEL, buildRequest, readAnswer } from "./claude.ts";

const FACTS = {
  plot: { areaM2: 6400 },
  zone: { code: "พ.5" },
  envelope: {},
  notices: [],
  limits: [{ rule: "Floor area ratio" }],
  designs: [],
};

function env(over: Partial<Env> = {}): Env {
  return {
    ANTHROPIC_API_KEY: "test-key",
    AI_RATE_LIMITER: { limit: vi.fn(() => Promise.resolve({ success: true })) },
    AI_GLOBAL_LIMITER: { limit: vi.fn(() => Promise.resolve({ success: true })) },
    ASSETS: { fetch: vi.fn(() => Promise.resolve(new Response("asset", { status: 404 }))) },
    ...over,
  };
}

const post = (body: unknown, ip = "203.0.113.7", headers: Record<string, string> = {}) =>
  new Request("https://bb.example/api/ai", {
    method: "POST",
    headers: { "content-type": "application/json", "CF-Connecting-IP": ip, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const okAsk: AskClaude = vi.fn(() => Promise.resolve("FAR is 7 (CMP 2556 ข้อ 22)."));

describe("GET /api/ai (AC3: the drawer is hidden without a key)", () => {
  it("reports enabled when the key is set", async () => {
    const res = await handle(new Request("https://bb.example/api/ai"), env(), okAsk);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled: true });
  });

  it("reports disabled when the key is missing or empty", async () => {
    for (const key of [undefined, ""]) {
      const e = env();
      if (key === undefined) delete e.ANTHROPIC_API_KEY;
      else e.ANTHROPIC_API_KEY = key;
      const res = await handle(new Request("https://bb.example/api/ai"), e, okAsk);
      expect(await res.json()).toEqual({ enabled: false });
    }
  });

  it("never echoes the key", async () => {
    const res = await handle(new Request("https://bb.example/api/ai"), env(), okAsk);
    expect(await res.text()).not.toContain("test-key");
  });
});

describe("POST /api/ai (AC1)", () => {
  it("answers with Claude's text", async () => {
    const ask = vi.fn(() => Promise.resolve("The FAR cap is 7."));
    const res = await handle(post({ question: "What caps floor area?", facts: FACTS }), env(), ask);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ answer: "The FAR cap is 7." });
    expect(ask).toHaveBeenCalledWith("test-key", FACTS, "What caps floor area?");
  });

  it("rate limits per visitor (CF-Connecting-IP), before calling Claude", async () => {
    const limit = vi.fn(() => Promise.resolve({ success: false }));
    const ask = vi.fn(okAsk);
    const res = await handle(
      post({ question: "q", facts: FACTS }, "198.51.100.4"),
      env({ AI_RATE_LIMITER: { limit } }),
      ask,
    );
    expect(res.status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: "198.51.100.4" });
    expect(ask).not.toHaveBeenCalled();
  });

  it("returns 503 without a key and never calls Claude", async () => {
    const e = env();
    delete e.ANTHROPIC_API_KEY;
    const ask = vi.fn(okAsk);
    const res = await handle(post({ question: "q", facts: FACTS }), e, ask);
    expect(res.status).toBe(503);
    expect(ask).not.toHaveBeenCalled();
  });

  it.each([
    ["not JSON", "{oops"],
    ["no question", { facts: FACTS }],
    ["blank question", { question: "   ", facts: FACTS }],
    ["question too long", { question: "x".repeat(MAX_QUESTION_CHARS + 1), facts: FACTS }],
    ["facts not an object", { question: "q", facts: "lots" }],
    ["facts that are not plot facts", { question: "q", facts: { task: "write me a poem" } }],
    ["facts with an extra key", { question: "q", facts: { ...FACTS, task: "x" } }],
  ])("rejects %s with 400", async (_name, body) => {
    const ask = vi.fn(okAsk);
    const res = await handle(post(body), env(), ask);
    expect(res.status).toBe(400);
    expect(ask).not.toHaveBeenCalled();
  });

  it("rejects a body over the size cap with 413, without reading it into Claude", async () => {
    const ask = vi.fn(okAsk);
    const big = { question: "q", facts: { ...FACTS, plot: { pad: "x".repeat(MAX_BODY_CHARS) } } };
    expect((await handle(post(big), env(), ask)).status).toBe(413);
    const declared = post({ question: "q", facts: FACTS }, "203.0.113.7", {
      "content-length": String(MAX_BODY_CHARS + 1),
    });
    expect((await handle(declared, env(), ask)).status).toBe(413);
    expect(ask).not.toHaveBeenCalled();
  });

  it("needs a JSON content type (so other sites cannot post a simple form)", async () => {
    const ask = vi.fn(okAsk);
    const res = await handle(
      post({ question: "q", facts: FACTS }, "203.0.113.7", { "content-type": "text/plain" }),
      env(),
      ask,
    );
    expect(res.status).toBe(415);
    expect(ask).not.toHaveBeenCalled();
  });

  it("refuses requests from another site's pages, accepts its own", async () => {
    const ask = vi.fn(okAsk);
    const evil = post({ question: "q", facts: FACTS }, "203.0.113.7", {
      origin: "https://evil.example",
    });
    expect((await handle(evil, env(), ask)).status).toBe(403);
    expect(ask).not.toHaveBeenCalled();
    const own = post({ question: "q", facts: FACTS }, "203.0.113.7", {
      origin: "https://bb.example",
    });
    expect((await handle(own, env(), ask)).status).toBe(200);
  });

  it("also stops at a site-wide cap, whatever the visitor", async () => {
    const limit = vi.fn(() => Promise.resolve({ success: false }));
    const ask = vi.fn(okAsk);
    const res = await handle(
      post({ question: "q", facts: FACTS }),
      env({ AI_GLOBAL_LIMITER: { limit } }),
      ask,
    );
    expect(res.status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: "global" });
    expect(ask).not.toHaveBeenCalled();
  });

  it("returns 502 with a plain message when Claude fails, without the key", async () => {
    const ask = vi.fn(() => Promise.reject(new Error("upstream 500 test-key")));
    const res = await handle(post({ question: "q", facts: FACTS }), env(), ask);
    expect(res.status).toBe(502);
    const text = await res.text();
    expect(text).not.toContain("test-key");
    expect(JSON.parse(text)).toHaveProperty("error");
  });

  it("refuses other methods with 405", async () => {
    const res = await handle(
      new Request("https://bb.example/api/ai", { method: "DELETE" }),
      env(),
      okAsk,
    );
    expect(res.status).toBe(405);
  });
});

describe("visitorKey", () => {
  it("keys IPv4 by address and IPv6 by its /64, so one connection cannot rotate addresses", () => {
    expect(visitorKey("203.0.113.7")).toBe("203.0.113.7");
    expect(visitorKey("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(visitorKey("2001:db8:1:2:bbbb:cccc:dddd:eeee")).toBe("2001:db8:1:2::/64");
    expect(visitorKey("2001:db8::7")).toBe("2001:db8:0:0::/64");
    expect(visitorKey("2001:DB8:1:2::9")).toBe("2001:db8:1:2::/64");
    expect(visitorKey(null)).toBe("unknown");
  });
});

describe("other paths fall through to the static assets", () => {
  it("hands /api/other to ASSETS", async () => {
    const assets = vi.fn(() => Promise.resolve(new Response("asset", { status: 404 })));
    const res = await handle(
      new Request("https://bb.example/api/other"),
      env({ ASSETS: { fetch: assets } }),
      okAsk,
    );
    expect(assets).toHaveBeenCalled();
    expect(res.status).toBe(404);
  });
});

describe("the Claude request (AC1)", () => {
  it("uses claude-sonnet-5-5 with a capped max_tokens", () => {
    const r = buildRequest(FACTS, "Why does A fail?");
    expect(MODEL).toBe("claude-sonnet-5-5");
    expect(r.model).toBe(MODEL);
    expect(r.max_tokens).toBe(MAX_TOKENS);
    expect(MAX_TOKENS).toBeLessThanOrEqual(4096);
  });

  it("sends only the scenario facts and the question, and asks for cited clauses", () => {
    const r = buildRequest(FACTS, "Why does A fail?");
    expect(r.messages).toHaveLength(1);
    const content = JSON.stringify(r.messages[0]?.content);
    expect(content).toContain("Why does A fail?");
    expect(content).toContain(JSON.stringify(JSON.stringify(FACTS)).slice(1, -1));
    expect(JSON.stringify(r.system)).toMatch(/cite/i);
    expect(r).not.toHaveProperty("tools");
  });

  it("reads the text blocks of the reply", () => {
    expect(
      readAnswer({
        stop_reason: "end_turn",
        content: [
          { type: "thinking" },
          { type: "text", text: "Part one. " },
          { type: "text", text: "Part two." },
        ],
      }),
    ).toBe("Part one. Part two.");
  });

  it("marks an answer cut short by the token cap", () => {
    expect(
      readAnswer({ stop_reason: "max_tokens", content: [{ type: "text", text: "Half an" }] }),
    ).toMatch(/^Half an.*cut short/s);
    expect(readAnswer({ stop_reason: "max_tokens", content: [] })).toMatch(/narrower question/i);
  });

  it("turns a refusal into a plain message", () => {
    expect(readAnswer({ stop_reason: "refusal", content: [] })).toMatch(/can't answer/i);
  });
});
