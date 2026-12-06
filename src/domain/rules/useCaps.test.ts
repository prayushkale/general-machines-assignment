// T042: plan ข้อ 22 para 2(8)–(10) use-in-zone road tests, applied as caps (research R9).
import { describe, expect, it } from "vitest";
import { PA5 } from "./data/pa5.ts";
import { useCaps } from "./limits.ts";

describe("พ.5 use tests are entered as cited data", () => {
  it("has hotel > 80 rooms → 12 m, retail > 10,000 m² → 16 m, office > 10,000 m² → 12 m", () => {
    expect(PA5.useTests.map((t) => [t.use, t.threshold, t.minRoadM, t.citation.clause])).toEqual([
      ["hotel", { rooms: 80 }, 12, "ข้อ 22 para 2(8)"],
      ["retail", { gfaM2: 10_000 }, 16, "ข้อ 22 para 2(9)"],
      ["office", { gfaM2: 10_000 }, 12, "ข้อ 22 para 2(10)"],
    ]);
  });
});

describe("useCaps (research R9)", () => {
  it("a 30 m road caps nothing", () => {
    expect(useCaps(PA5, 30, false)).toEqual({});
  });

  it("an 11 m road caps hotel rooms at 80 and office and retail at 10,000 m²", () => {
    const caps = useCaps(PA5, 11, false);
    expect(caps.hotel?.maxRooms).toBe(80);
    expect(caps.office?.maxGfaM2).toBe(10_000);
    expect(caps.retail?.maxGfaM2).toBe(10_000);
    expect(caps.hotel?.citation.clause).toBe("ข้อ 22 para 2(8)");
  });

  it("a 12 m road passes the hotel and office tests but not retail (16 m)", () => {
    expect(Object.keys(useCaps(PA5, 12, false))).toEqual(["retail"]);
  });

  it("a 16 m road passes every test", () => {
    expect(useCaps(PA5, 16, false)).toEqual({});
  });

  it("a station within 500 m exempts every test, even on an 8 m road", () => {
    expect(useCaps(PA5, 8, true)).toEqual({});
  });
});
