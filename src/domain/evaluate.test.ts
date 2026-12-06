// Contract tests G1 (limits part) and G2 (30,000 m² cap) from contracts/domain-api.md.
// Ratchadamri benchmark: 6,400 m² square, zone พ.5, 30 m road, hotel with retail below.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  type EvaluationInput,
  type LimitRow,
  type Vec2,
} from "./index.ts";

/** 80 m × 80 m square about the origin; edge 3 (west side, corner 3 → 0) faces the road. */
const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];

function ratchadamri(overrides: Partial<EvaluationInput> = {}): EvaluationInput {
  return {
    plotLocal: SQUARE_80,
    frontageEdge: 3,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
    ...overrides,
  };
}

function okLimits(input: EvaluationInput): LimitRow[] {
  const result = evaluate(input);
  if (result.status !== "ok") throw new Error(`expected ok, got ${JSON.stringify(result)}`);
  return result.limits;
}

function row(limits: LimitRow[], key: LimitRow["key"]): LimitRow {
  const found = limits.find((r) => r.key === key);
  if (!found) throw new Error(`no ${key} row in ${limits.map((r) => r.key).join(", ")}`);
  return found;
}

const clauses = (r: LimitRow) => r.citations.map((c) => `${c.source} ${c.clause}`);

describe("G1: Ratchadamri limits (SC-001)", () => {
  const limits = okLimits(ratchadamri());

  it("caps floor area at 64,000 m² by FAR 10:1 (plan ข้อ 22 para 3(1))", () => {
    const r = row(limits, "floor-area");
    expect(r.permitted).toBe(64_000);
    expect(r.ruleId).toBe("far");
    expect(r.governing).toBe(true);
    expect(clauses(r)).toContain("bkk-plan-2556 ข้อ 22 para 3(1)");
  });

  it("requires open space ≥ 1,920 m² (OSR 3 % of 64,000 beats 10 % of land for a hotel)", () => {
    const r = row(limits, "open-space");
    expect(r.op).toBe("≥");
    expect(r.permitted).toBe(1_920);
    expect(r.ruleId).toBe("osr");
  });

  it("requires permeable green ≥ 960 m² (half the required open space)", () => {
    const r = row(limits, "permeable");
    expect(r.op).toBe("≥");
    expect(r.permitted).toBe(960);
  });

  it("sets back 6 m on all boundaries (MR 33 ข้อ 4)", () => {
    const r = row(limits, "setback");
    expect(r.permitted).toBe(6);
    expect(r.ruleId).toBe("setback-high");
    expect(clauses(r)).toContain("mr33 ข้อ 4");
  });

  it("allows 72 m at the street-side setback line: 2 × (30 m road + 6 m)", () => {
    const r = row(limits, "height-plane");
    expect(r.permitted).toBe(72);
    expect(clauses(r).some((c) => c.startsWith("bma-2544 ข้อ 49"))).toBe(true);
  });

  it("lists cut rows, then test rows, then the To settle row, in DESIGN §7.3 order", () => {
    expect(limits.map((r) => r.key)).toEqual([
      "setback",
      "height-plane",
      "floor-area",
      "open-space",
      "permeable",
      "building-class",
      "road-frontage",
      "far-bonus",
    ]);
    expect(limits.map((r) => r.kind)).toEqual([
      "cut",
      "cut",
      "cut",
      "cut",
      "cut",
      "test",
      "test",
      "settle",
    ]);
  });

  it("shows the FAR bonus as To settle, off, against MR 33's 10:1 cap (FR-017)", () => {
    const r = row(limits, "far-bonus");
    expect(r.status).toBe("to-settle");
    expect(r.permitted).toBe("Off");
    expect(clauses(r).some((c) => c.startsWith("mr33 ข้อ 5"))).toBe(true);
  });

  it("raises the FAR_BONUS_OFF and ONE_ROAD_ONLY notices", () => {
    const result = evaluate(ratchadamri());
    expect(result.status === "ok" && result.notices).toEqual(
      expect.arrayContaining(["FAR_BONUS_OFF", "ONE_ROAD_ONLY"]),
    );
  });

  it("reports the plot as 6,400 m² = 4 rai 0 ngan 0 wah with an 80 m frontage", () => {
    const result = evaluate(ratchadamri());
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.plot.areaM2).toBeCloseTo(6_400, 6);
    expect(result.plot.areaRaiNganWah).toEqual({ rai: 4, ngan: 0, wah: 0 });
    expect(result.plot.frontageLengthM).toBeCloseTo(80, 6);
  });
});

describe("whole square metres", () => {
  it("rounds the floor-area cap down to whole m² (a maximum never rounds up)", () => {
    // 79.993 m × 80 m = 6,399.44 m² → FAR 10:1 = 63,994.4 → 63,994 m².
    const plot: Vec2[] = [
      [-39.9965, -40],
      [39.9965, -40],
      [39.9965, 40],
      [-39.9965, 40],
    ];
    const r = row(okLimits(ratchadamri({ plotLocal: plot })), "floor-area");
    expect(r.permitted).toBe(63_994);
  });
});

describe("open space for residential use (FR-011)", () => {
  it("needs 30 % of land for a condo: 1,920 m² from MR 33 ข้อ 6 ties OSR and is reported", () => {
    const r = row(okLimits(ratchadamri({ buildingType: "condo" })), "open-space");
    expect(r.permitted).toBe(1_920);
  });

  it("lets land open space govern when it is larger than OSR (condo, 12 m road)", () => {
    // Road cap 30,000 → OSR 900 m²; 30 % of 6,400 m² land = 1,920 m².
    const r = row(okLimits(ratchadamri({ buildingType: "condo", roadWidthM: 12 })), "open-space");
    expect(r.permitted).toBe(1_920);
    expect(r.ruleId).toBe("land-open");
    expect(clauses(r)).toContain("mr33 ข้อ 6");
  });
});

describe("G2: road caps floor area (SC-002)", () => {
  it("W = 12 m: floor-area cap 30,000 m², Governs, cites MR 33 ข้อ 2", () => {
    const r = row(okLimits(ratchadamri({ roadWidthM: 12 })), "floor-area");
    expect(r.permitted).toBe(30_000);
    expect(r.governing).toBe(true);
    expect(r.ruleId).toBe("mr33-road");
    expect(clauses(r).some((c) => c.startsWith("mr33 ข้อ 2"))).toBe(true);
  });

  it("W = 18 m: the road allows more than 30,000 m², so FAR governs again", () => {
    const r = row(okLimits(ratchadamri({ roadWidthM: 18 })), "floor-area");
    expect(r.permitted).toBe(64_000);
    expect(r.ruleId).toBe("far");
  });

  it("W = 8 m: no high-rise or extra-large building, so floor area stays below 10,000 m²", () => {
    const limits = okLimits(ratchadamri({ roadWidthM: 8 }));
    const cap = row(limits, "floor-area");
    expect(cap.op).toBe("<");
    expect(cap.permitted).toBe(10_000);
    expect(cap.ruleId).toBe("mr33-road");
    expect(row(limits, "building-class").pass).toBe(false);
  });

  it("frontage under 12 m also rules out high-rise, whatever the road width", () => {
    // 10 m wide × 100 m deep plot, short edge 0 on the road.
    const narrow: Vec2[] = [
      [-5, -50],
      [5, -50],
      [5, 50],
      [-5, 50],
    ];
    const limits = okLimits(ratchadamri({ plotLocal: narrow, frontageEdge: 0 }));
    expect(row(limits, "road-frontage").pass).toBe(false);
    expect(row(limits, "floor-area").op).toBe("<");
  });
});

describe("low-rise setbacks when MR 33 cannot apply (research R4)", () => {
  it("W = 8 m: road side 6 m from the centreline (2 m from the edge), 3 m elsewhere", () => {
    const limits = okLimits(ratchadamri({ roadWidthM: 8 }));
    const r = row(limits, "setback");
    expect(r.ruleId).toBe("setback-low");
    expect(r.permitted).toBe(3);
    expect(r.note).toMatch(/road side 2 m/);
    // Street-line height uses the road-side setback: 2 × (8 + 2) = 20 m.
    expect(row(limits, "height-plane").permitted).toBe(20);
  });
});

describe("invalid input never throws (FR-054)", () => {
  it("returns ROAD_WIDTH_MISSING when the road width is unknown", () => {
    const result = evaluate(ratchadamri({ roadWidthM: null }));
    expect(result).toEqual({
      status: "invalid",
      issues: [expect.objectContaining({ code: "ROAD_WIDTH_MISSING" })],
    });
  });

  it("returns PLOT_TOO_FEW_CORNERS for two corners", () => {
    const result = evaluate(
      ratchadamri({
        plotLocal: [
          [0, 0],
          [1, 1],
        ],
        frontageEdge: 0,
      }),
    );
    expect(result.status === "invalid" && result.issues.map((i) => i.code)).toEqual([
      "PLOT_TOO_FEW_CORNERS",
    ]);
  });

  it("returns PLOT_SELF_INTERSECTS for a bow-tie", () => {
    const bowtie: Vec2[] = [
      [0, 0],
      [10, 10],
      [10, 0],
      [0, 10],
    ];
    const result = evaluate(ratchadamri({ plotLocal: bowtie, frontageEdge: 0 }));
    expect(result.status === "invalid" && result.issues.map((i) => i.code)).toContain(
      "PLOT_SELF_INTERSECTS",
    );
  });

  it("returns FRONTAGE_EDGE_INVALID when the frontage index is out of range", () => {
    const result = evaluate(ratchadamri({ frontageEdge: 9 }));
    expect(result.status === "invalid" && result.issues.map((i) => i.code)).toEqual([
      "FRONTAGE_EDGE_INVALID",
    ]);
  });
});

describe("determinism", () => {
  it("gives the same limits for clockwise corner order with the same frontage edge", () => {
    // Reversed order: the west edge sits between new corners 3 and 0, so it is still edge 3.
    const cw: Vec2[] = [...SQUARE_80].reverse();
    expect(okLimits(ratchadamri({ plotLocal: cw, frontageEdge: 3 }))).toEqual(
      okLimits(ratchadamri()),
    );
  });

  it("keeps the chosen frontage edge when the corner order is reversed", () => {
    const narrow: Vec2[] = [
      [-5, -50],
      [5, -50],
      [5, 50],
      [-5, 50],
    ];
    // Edge 0 (short south side) of the CCW list is edge 2 of the reversed list.
    const reversed = [...narrow].reverse();
    const a = evaluate(ratchadamri({ plotLocal: narrow, frontageEdge: 0 }));
    const b = evaluate(ratchadamri({ plotLocal: reversed, frontageEdge: 2 }));
    expect(a.status === "ok" && a.plot.frontageLengthM).toBeCloseTo(10, 6);
    expect(b).toEqual(a);
  });
});
