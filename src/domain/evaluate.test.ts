// Contract tests G1 (limits part) and G2 (30,000 m² cap) from contracts/domain-api.md.
// Ratchadamri benchmark: 6,400 m² square, zone พ.5, 30 m road, hotel with retail below.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  validatePlot,
  viewFor,
  type EvaluationInput,
  type LimitRow,
  type Vec2,
} from "./index.ts";
import { lowRiseRoadSetbackM } from "./rules/limits.ts";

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

/** Rectangle `front` m along the road × `depth` m deep; edge 0 faces the road. */
function rect(front: number, depth: number): Vec2[] {
  return [
    [-front / 2, -depth / 2],
    [front / 2, -depth / 2],
    [front / 2, depth / 2],
    [-front / 2, depth / 2],
  ];
}

describe("BMA ข้อ 50 road-side setback breakpoints (research R4)", () => {
  // Every building type here is commercial, public or over 8 m, so roads under 10 m
  // need 6 m from the centreline; the 3 m rule for roads under 6 m is the weaker one.
  it.each([
    [4, 4],
    [5.9, 3.05],
    [6, 3],
    [9.9, 1.05],
    [10, 1],
    [20, 2],
    [21, 2],
  ])("road %d m → %d m from the plot edge", (w, expected) => {
    expect(lowRiseRoadSetbackM(w)).toBeCloseTo(expected, 9);
  });

  it("W = 5 m: road side 3.5 m from the edge, street-line height 2 × (5 + 3.5) = 17 m", () => {
    const limits = okLimits(ratchadamri({ roadWidthM: 5 }));
    expect(row(limits, "setback").note).toMatch(/road side 3\.5 m/);
    expect(row(limits, "height-plane").permitted).toBe(17);
  });
});

describe("height when only low-rise is allowed (strictest wins)", () => {
  it("frontage 10 m on a 30 m road: under 23 m, not the 64 m height plane", () => {
    const limits = okLimits(ratchadamri({ plotLocal: rect(10, 100), frontageEdge: 0 }));
    const h = row(limits, "height-plane");
    expect(h.permitted).toBe(23);
    expect(h.op).toBe("<");
    expect(h.ruleId).toBe("building-class");
    expect(clauses(h)[0]).toBe("mr33 ข้อ 1");
    expect(h.note).toMatch(/64 m/);
  });

  it("W = 8 m: the 20 m height plane is already under 23 m, so it still governs", () => {
    const h = row(okLimits(ratchadamri({ roadWidthM: 8 })), "height-plane");
    expect(h.permitted).toBe(20);
    expect(h.op).toBe("≤");
    expect(h.ruleId).toBe("height-plane");
  });
});

describe("MR 33 ข้อ 2 thresholds are inclusive", () => {
  it("W = 10 m exactly allows high-rise; W = 9 m does not", () => {
    expect(row(okLimits(ratchadamri({ roadWidthM: 10 })), "building-class").pass).toBe(true);
    expect(row(okLimits(ratchadamri({ roadWidthM: 9 })), "building-class").pass).toBe(false);
  });

  it("W = 17 m keeps the 30,000 m² cap; W = 18 m lifts it", () => {
    expect(row(okLimits(ratchadamri({ roadWidthM: 17 })), "floor-area").permitted).toBe(30_000);
    expect(row(okLimits(ratchadamri({ roadWidthM: 18 })), "floor-area").permitted).toBe(64_000);
  });

  it("frontage exactly 12 m passes, even on a rotated plot with float noise", () => {
    const t = 0.3;
    const rotated = rect(12, 100).map(
      ([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)] as Vec2,
    );
    for (const plotLocal of [rect(12, 100), rotated]) {
      expect(row(okLimits(ratchadamri({ plotLocal, frontageEdge: 0 })), "road-frontage").pass).toBe(
        true,
      );
    }
  });
});

describe("ties pick a rule deterministically", () => {
  it("low-rise tie (1,000 m² on an 8 m road): FAR and the cap both give 10,000, the cap governs", () => {
    const cap = row(
      okLimits(ratchadamri({ plotLocal: rect(25, 40), frontageEdge: 0, roadWidthM: 8 })),
      "floor-area",
    );
    expect(cap.permitted).toBe(10_000);
    expect(cap.ruleId).toBe("mr33-road");
    expect(cap.op).toBe("<");
  });

  it("high-rise tie (3,000 m² on a 12 m road): FAR and the cap both give 30,000, FAR governs", () => {
    const cap = row(
      okLimits(ratchadamri({ plotLocal: rect(50, 60), frontageEdge: 0, roadWidthM: 12 })),
      "floor-area",
    );
    expect(cap.permitted).toBe(30_000);
    expect(cap.ruleId).toBe("far");
    expect(clauses(cap)[0]).toMatch(/^bkk-plan-2556/);
  });

  it("open-space tie (condo, 30 m road): OSR and 30 % of land both give 1,920, OSR is reported", () => {
    const open = row(okLimits(ratchadamri({ buildingType: "condo" })), "open-space");
    expect(open.permitted).toBe(1_920);
    expect(open.ruleId).toBe("osr");
  });
});

describe("FAR bonus note explains the conflict (AC6)", () => {
  it("names FAR 12:1 against MR 33's 10:1 cap", () => {
    const note = row(okLimits(ratchadamri()), "far-bonus").note ?? "";
    expect(note).toMatch(/FAR 12:1/);
    expect(note).toMatch(/10:1/);
  });
});

describe("degenerate input is reported, never shown as numbers", () => {
  it.each<[string, Vec2[]]>([
    [
      "collinear corners",
      [
        [0, 0],
        [5, 0],
        [10, 0],
      ],
    ],
    [
      "a NaN corner",
      [
        [0, 0],
        [10, 0],
        [Number.NaN, 10],
      ],
    ],
    [
      "an infinite corner",
      [
        [0, 0],
        [10, 0],
        [10, Number.POSITIVE_INFINITY],
      ],
    ],
  ])("%s → PLOT_ZERO_AREA", (_label, plotLocal) => {
    const result = evaluate(ratchadamri({ plotLocal, frontageEdge: 0 }));
    expect(result.status === "invalid" && result.issues.map((i) => i.code)).toContain(
      "PLOT_ZERO_AREA",
    );
  });

  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])(
    "road width %d → ROAD_WIDTH_MISSING",
    (w) => {
      const result = evaluate(ratchadamri({ roadWidthM: w }));
      expect(result.status === "invalid" && result.issues.map((i) => i.code)).toEqual([
        "ROAD_WIDTH_MISSING",
      ]);
    },
  );

  it("validatePlot flags a flat plot and accepts a real one", () => {
    expect(
      validatePlot([
        [100.54, 13.74],
        [100.541, 13.74],
        [100.542, 13.74],
      ]).map((i) => i.code),
    ).toEqual(["PLOT_ZERO_AREA"]);
    expect(
      validatePlot([
        [100.54, 13.74],
        [100.541, 13.74],
        [100.541, 13.741],
      ]),
    ).toEqual([]);
  });
});

describe("G2 low-rise: W = 8 → no design ≥ 23 m or ≥ 10,000 m² (SC-002)", () => {
  const result = evaluate(ratchadamri({ roadWidthM: 8 }));

  it.each(["slab", "podium-tower", "stepped"] as const)("%s stays low-rise", (typology) => {
    if (result.status !== "ok") throw new Error("expected ok");
    const d = result.designs.find((x) => x.typology === typology);
    expect(d).toBeDefined();
    expect(d?.class).toBe("low");
    expect(d?.heightM).toBeLessThan(23);
    expect(d?.totalGfaM2).toBeLessThan(10_000);
    expect(d?.envelope.setbacksM[3]).toBe(lowRiseRoadSetbackM(8));
  });
});

describe("viewFor: the envelope and rules table follow the selected design's class (review I2)", () => {
  // 20 m × 20 m on a 30 m road: high-rise is allowed, but the slab fits more floor area low-rise.
  const r = evaluate(
    ratchadamri({
      plotLocal: [
        [0, 0],
        [20, 0],
        [20, 20],
        [0, 20],
      ],
      frontageEdge: 0,
      buildingType: "condo",
    }),
  );
  if (r.status !== "ok") throw new Error("expected ok");
  const slab = r.designs.find((d) => d.typology === "slab");
  const stepped = r.designs.find((d) => d.typology === "stepped");

  it("the fixture really has a low-rise design under a high-rise envelope", () => {
    expect(r.envelope.class).toBe("high");
    expect(slab?.class).toBe("low");
    expect(stepped?.class).toBe("high");
  });

  it("a low-rise-by-choice design gets the low envelope and low-rise rows, with the reason", () => {
    const v = viewFor(r, slab ?? null);
    expect(v.envelope.class).toBe("low");
    expect(v.lowRiseByChoice).toBe(true);
    const cls = v.limits.find((row) => row.key === "building-class");
    expect(cls?.pass).toBe(true);
    expect(cls?.permitted).toBe("Low-rise chosen");
    expect(cls?.note).toMatch(/more floor area/);
    // Every row describes the low-rise class, like the envelope drawn.
    expect(v.limits).toEqual(r.lowRiseLimits);
  });

  it("a design of the envelope's own class keeps the evaluation's envelope and rows", () => {
    const v = viewFor(r, stepped ?? null);
    expect(v.envelope).toBe(r.envelope);
    expect(v.limits).toBe(r.limits);
    expect(v.lowRiseByChoice).toBe(false);
    expect(viewFor(r, null).limits).toBe(r.limits);
  });
});

describe("Story 11 (US6-1, PK-47): second zone ย.10 (Bangkok Plan ข้อ 17)", () => {
  it("Ratchadamri as a condo in ย.10: FAR 8:1 (51,200 m²), OSR 4 % (≥ 2,048 m²), clauses cited", () => {
    const result = evaluate(ratchadamri({ zone: RULESETS["ย.10"], buildingType: "condo" }));
    if (result.status !== "ok") throw new Error("expected ok");
    expect(result.zone.code).toBe("ย.10");

    const floor = row(result.limits, "floor-area");
    expect(floor.permitted).toBe(51_200);
    expect(floor.ruleId).toBe("far");
    expect(floor.governing).toBe(true);
    expect(floor.note).toContain("FAR 8:1");
    expect(clauses(floor)[0]).toBe("bkk-plan-2556 ข้อ 17 para 3(1)");

    // OSR 4 % × 51,200 = 2,048 m² beats 30 % × 6,400 = 1,920 m².
    const open = row(result.limits, "open-space");
    expect(open.op).toBe("≥");
    expect(open.permitted).toBe(2_048);
    expect(open.ruleId).toBe("osr");
    expect(open.note).toContain("OSR 4 %");
    expect(clauses(open)[0]).toBe("bkk-plan-2556 ข้อ 17 para 3(2)");

    // Half of required open space = 1,024 m², citing ข้อ 17 para 3(2) (not พ.5's ข้อ 22).
    const perm = row(result.limits, "permeable");
    expect(perm.op).toBe("≥");
    expect(perm.permitted).toBe(1_024);
    expect(clauses(perm)).toEqual(["bkk-plan-2556 ข้อ 17 para 3(2)"]);

    // FAR bonus: 8 × 1.2 = 9.6:1 stays within MR 33's 10:1 cap (no conflict), still off pending approval.
    const bonus = row(result.limits, "far-bonus");
    expect(bonus.meaning).toMatch(/stays within MR 33/);
    expect(bonus.meaning).not.toMatch(/may forbid it/);
    expect(bonus.note).toMatch(/FAR 9\.6:1/);
    expect(bonus.note).toMatch(/stays within MR 33/);

    // Every design's floor area stays within 51,200 m² and checklist cites ข้อ 17.
    for (const d of result.designs) {
      expect(d.gfaCapM2).toBe(51_200);
      expect(d.totalGfaM2).toBeLessThanOrEqual(51_200 + 1e-6);
      const floorItem = d.checklist.find((i) => i.key === "floor-area");
      expect(floorItem?.citations[0]?.clause).toBe("ข้อ 17 para 3(1)");
      const openItem = d.checklist.find((i) => i.key === "open-space");
      expect(openItem?.citations[0]?.clause).toBe("ข้อ 17 para 3(2)");
      const permItem = d.checklist.find((i) => i.key === "permeable");
      expect(permItem?.citations.map((c) => c.clause)).toEqual(["ข้อ 17 para 3(2)"]);
    }
  });
});

describe("T083: LARGE_PLOT_PARTIAL and ONE_ROAD_ONLY notices", () => {
  const rect = (w: number, h: number): Vec2[] => [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ];

  it("does not raise LARGE_PLOT_PARTIAL at or below 10 ha (100,000 m²)", () => {
    const exact = evaluate(ratchadamri({ plotLocal: rect(400, 250) }));
    expect(exact.status).toBe("ok");
    if (exact.status === "ok") {
      expect(exact.plot.areaM2).toBeCloseTo(100_000, 6);
      expect(exact.notices).not.toContain("LARGE_PLOT_PARTIAL");
      expect(exact.notices).toContain("ONE_ROAD_ONLY");
    }
  });

  it("raises LARGE_PLOT_PARTIAL above 10 ha and still computes designs", () => {
    const huge = evaluate(ratchadamri({ plotLocal: rect(400, 300) }));
    expect(huge.status).toBe("ok");
    if (huge.status === "ok") {
      expect(huge.plot.areaM2).toBeCloseTo(120_000, 6);
      expect(huge.notices).toContain("LARGE_PLOT_PARTIAL");
      expect(huge.notices).toContain("ONE_ROAD_ONLY");
      expect(huge.designs).toHaveLength(3);
    }
  });
});
