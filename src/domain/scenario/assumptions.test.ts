// Editable assumptions are range-checked (data-model.md Assumptions, FR-052, spec Edge Case
// "Extreme assumption values"): an out-of-range value is a coded issue naming the field and its
// allowed range, and evaluate() refuses it rather than computing nonsense.
import { describe, expect, it } from "vitest";
import { evaluate, RULESETS, type Vec2 } from "../index.ts";
import {
  ASSUMPTION_FIELDS,
  assumptionIssues,
  DEFAULT_ASSUMPTIONS,
  type Assumptions,
} from "./assumptions.ts";

const withA = (patch: Partial<Assumptions>): Assumptions => ({ ...DEFAULT_ASSUMPTIONS, ...patch });
const withF2f = (use: keyof Assumptions["f2f"], v: number): Assumptions =>
  withA({ f2f: { ...DEFAULT_ASSUMPTIONS.f2f, [use]: v } });

const fieldsOf = (a: Assumptions) => assumptionIssues(a).map((i) => i.field);

describe("assumption ranges (data-model.md Assumptions)", () => {
  it("accepts the defaults", () => {
    expect(assumptionIssues(DEFAULT_ASSUMPTIONS)).toEqual([]);
  });

  it.each<[string, Assumptions, string, string]>([
    ["efficiency 0 %", withA({ efficiency: 0 }), "efficiency", "40–95 %"],
    ["efficiency 0.39", withA({ efficiency: 0.39 }), "efficiency", "40–95 %"],
    ["efficiency 0.96", withA({ efficiency: 0.96 }), "efficiency", "40–95 %"],
    ["condo unit 0 m²", withA({ condoUnitM2: 0 }), "condoUnitM2", "20–300 m²"],
    ["condo unit 301 m²", withA({ condoUnitM2: 301 }), "condoUnitM2", "20–300 m²"],
    ["hotel room 17 m²", withA({ hotelRoomM2: 17 }), "hotelRoomM2", "18–150 m²"],
    ["hotel room 151 m²", withA({ hotelRoomM2: 151 }), "hotelRoomM2", "18–150 m²"],
    ["residential f2f 2.4 m", withF2f("residential", 2.4), "f2f.residential", "2.5–8 m"],
    ["hotel f2f 8.1 m", withF2f("hotel", 8.1), "f2f.hotel", "2.5–8 m"],
    ["office f2f 0 m", withF2f("office", 0), "f2f.office", "2.5–8 m"],
    ["retail f2f 9 m", withF2f("retail", 9), "f2f.retail", "2.5–8 m"],
    ["parking f2f 2 m", withF2f("parking", 2), "f2f.parking", "2.5–8 m"],
    ["podium floors 7", withA({ podiumFloors: 7 }), "podiumFloors", "0–6"],
    ["podium floors 1.5", withA({ podiumFloors: 1.5 }), "podiumFloors", "0–6"],
    ["podium floors −1", withA({ podiumFloors: -1 }), "podiumFloors", "0–6"],
    ["basement levels 5", withA({ basementLevels: 5 }), "basementLevels", "0–4"],
    ["basement levels 0.5", withA({ basementLevels: 0.5 }), "basementLevels", "0–4"],
    ["parking 19 m² a space", withA({ parkingM2PerSpace: 19 }), "parkingM2PerSpace", "20–50 m²"],
    ["parking 51 m² a space", withA({ parkingM2PerSpace: 51 }), "parkingM2PerSpace", "20–50 m²"],
    [
      "mixed split summing to 90",
      withA({ mixedSplit: { retail: 20, office: 30, residential: 40 } }),
      "mixedSplit",
      "100 %",
    ],
    [
      "mixed split with a fraction",
      withA({ mixedSplit: { retail: 20.5, office: 39.5, residential: 40 } }),
      "mixedSplit",
      "whole numbers",
    ],
    [
      "mixed split with a negative share",
      withA({ mixedSplit: { retail: -10, office: 70, residential: 40 } }),
      "mixedSplit",
      "100 %",
    ],
  ])("rejects %s with ASSUMPTION_OUT_OF_RANGE and its range", (_, a, field, range) => {
    const issues = assumptionIssues(a);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "ASSUMPTION_OUT_OF_RANGE", field });
    expect(issues[0]?.message).toContain(range);
  });

  it("accepts both ends of every range", () => {
    for (const f of ASSUMPTION_FIELDS) {
      for (const v of [f.min, f.max]) {
        const a = f.field.startsWith("f2f.")
          ? withF2f(f.field.slice(4) as keyof Assumptions["f2f"], v)
          : withA({ [f.field]: v });
        expect(fieldsOf(a), `${f.field} = ${String(v)}`).toEqual([]);
      }
    }
  });

  it("rejects NaN and infinity in every numeric field", () => {
    for (const f of ASSUMPTION_FIELDS) {
      for (const v of [Number.NaN, Infinity]) {
        const a = f.field.startsWith("f2f.")
          ? withF2f(f.field.slice(4) as keyof Assumptions["f2f"], v)
          : withA({ [f.field]: v });
        expect(fieldsOf(a)).toEqual([f.field]);
      }
    }
  });

  it("lists one field per editable number, with the data-model ranges", () => {
    expect(ASSUMPTION_FIELDS.map((f) => [f.field, f.min, f.max])).toEqual([
      ["efficiency", 0.4, 0.95],
      ["condoUnitM2", 20, 300],
      ["hotelRoomM2", 18, 150],
      ["f2f.residential", 2.5, 8],
      ["f2f.hotel", 2.5, 8],
      ["f2f.office", 2.5, 8],
      ["f2f.retail", 2.5, 8],
      ["f2f.parking", 2.5, 8],
      ["podiumFloors", 0, 6],
      ["basementLevels", 0, 4],
      ["parkingM2PerSpace", 20, 50],
    ]);
  });
});

describe("evaluate() refuses out-of-range assumptions (G8)", () => {
  const SQUARE: Vec2[] = [
    [-40, -40],
    [40, -40],
    [40, 40],
    [-40, 40],
  ];

  it("returns invalid with the assumption issue instead of a result", () => {
    const result = evaluate({
      plotLocal: SQUARE,
      frontageEdge: 3,
      roadWidthM: 30,
      zone: RULESETS["พ.5"],
      zoneIsWhatIf: false,
      nearStation: false,
      buildingType: "condo",
      assumptions: withA({ condoUnitM2: 0, efficiency: 0 }),
    });
    expect(result.status).toBe("invalid");
    if (result.status !== "invalid") return;
    expect(result.issues.map((i) => [i.code, i.field])).toEqual([
      ["ASSUMPTION_OUT_OF_RANGE", "efficiency"],
      ["ASSUMPTION_OUT_OF_RANGE", "condoUnitM2"],
    ]);
  });
});
