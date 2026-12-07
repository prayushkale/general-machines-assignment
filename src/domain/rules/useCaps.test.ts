// T042 & T090: plan ข้อ 22 (พ.5) and ข้อ 17 (ย.10) use-in-zone road tests, applied as caps (R9).
import { describe, expect, it } from "vitest";
import { PA5 } from "./data/pa5.ts";
import { YA10 } from "./data/ya10.ts";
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

describe("ย.10 use tests are entered as cited data (ข้อ 17 para 2(8)–(10))", () => {
  it("has hotel > 80 rooms → 12 m, retail > 5,000 → 12 m and > 10,000 → 16 m, office > 10,000 → 12 m", () => {
    expect(YA10.useTests.map((t) => [t.use, t.threshold, t.minRoadM, t.citation.clause])).toEqual([
      ["hotel", { rooms: 80 }, 12, "ข้อ 17 para 2(8)"],
      ["retail", { gfaM2: 5_000 }, 12, "ข้อ 17 para 2(9)(ก)"],
      ["retail", { gfaM2: 10_000 }, 16, "ข้อ 17 para 2(9)(ข)"],
      ["office", { gfaM2: 10_000 }, 12, "ข้อ 17 para 2(10)"],
    ]);
  });

  it("an 11 m road keeps the stricter 5,000 m² retail cap (not overwritten by 10,000 m²)", () => {
    const caps = useCaps(YA10, 11, false);
    expect(caps.hotel?.maxRooms).toBe(80);
    expect(caps.retail?.maxGfaM2).toBe(5_000);
    expect(caps.retail?.minRoadM).toBe(12);
    expect(caps.retail?.citation.clause).toBe("ข้อ 17 para 2(9)(ก)");
    expect(caps.office?.maxGfaM2).toBe(10_000);
  });

  it("a 12 m road passes hotel, office and 5,000 m² retail, leaving the 10,000 m² retail cap (16 m)", () => {
    const caps = useCaps(YA10, 12, false);
    expect(Object.keys(caps)).toEqual(["retail"]);
    expect(caps.retail?.maxGfaM2).toBe(10_000);
    expect(caps.retail?.minRoadM).toBe(16);
    expect(caps.retail?.citation.clause).toBe("ข้อ 17 para 2(9)(ข)");
  });

  it("a 16 m road or a station within 500 m passes every test", () => {
    expect(useCaps(YA10, 16, false)).toEqual({});
    expect(useCaps(YA10, 8, true)).toEqual({});
  });

  it("keeps the strictest cap regardless of useTests ordering", () => {
    const reversed = { ...YA10, useTests: [...YA10.useTests].reverse() };
    const caps = useCaps(reversed, 11, false);
    expect(caps.retail?.maxGfaM2).toBe(5_000);
    expect(caps.retail?.minRoadM).toBe(12);
    expect(caps.retail?.citation.clause).toBe("ข้อ 17 para 2(9)(ก)");
  });
});
