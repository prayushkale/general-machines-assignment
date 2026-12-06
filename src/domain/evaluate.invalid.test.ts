// Contract G8 (contracts/domain-api.md): invalid input returns status "invalid" with a coded
// issue and never throws. Random junk scenarios, plus the outside-plan and what-if notices.
// data-model.md Scenario.plot: 3–100 corners, simple (no crossing edges), area > 0.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  estimateRoadWidth,
  suggestFrontage,
  type EvaluationInput,
  type IssueCode,
  type Vec2,
} from "./index.ts";

const CODES: readonly IssueCode[] = [
  "PLOT_TOO_FEW_CORNERS",
  "PLOT_TOO_MANY_CORNERS",
  "PLOT_ZERO_AREA",
  "PLOT_SELF_INTERSECTS",
  "PLOT_REPEATED_CORNER",
  "PLOT_OUT_OF_RANGE",
  "FRONTAGE_EDGE_INVALID",
  "ROAD_WIDTH_MISSING",
];

const SQUARE: Vec2[] = [
  [-20, -20],
  [20, -20],
  [20, 20],
  [-20, 20],
];

function input(overrides: Partial<EvaluationInput>): EvaluationInput {
  return {
    plotLocal: SQUARE,
    frontageEdge: 0,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "mixed",
    assumptions: DEFAULT_ASSUMPTIONS,
    ...overrides,
  };
}

/** Any number a broken caller might send: NaN, ±Infinity, -0, huge, tiny. */
const junkNumber = fc.oneof(
  fc.double(),
  fc.constantFrom(Number.NaN, Infinity, -Infinity, -0, 1e308, -1e308, 5e-324),
  fc.integer({ min: -5, max: 200 }),
);
const junkPoint: fc.Arbitrary<Vec2> = fc.tuple(junkNumber, junkNumber);
const junkPlot = fc.oneof(
  fc.array(junkPoint, { maxLength: 8 }),
  // Repeated corners and collinear runs: zero area.
  fc.array(fc.constantFrom<Vec2>([0, 0], [1, 1], [2, 2]), { maxLength: 6 }),
  // A square far bigger than any real plot (clipper2 throws past its safe-integer range).
  fc.double({ min: 1e7, max: 1e15, noNaN: true }).map((side): Vec2[] => [
    [0, 0],
    [side, 0],
    [side, side],
    [0, side],
  ]),
  // Over the 100-corner limit.
  fc.array(fc.tuple(fc.double({ min: -50, max: 50, noNaN: true }), fc.constant(0)), {
    minLength: 101,
    maxLength: 140,
  }),
);
const junkScenario = fc.record({
  plotLocal: junkPlot,
  frontageEdge: junkNumber,
  roadWidthM: fc.oneof(junkNumber, fc.constant(null)),
  buildingType: fc.constantFrom(
    "office-retail",
    "condo",
    "hotel-retail",
    "retail-leisure",
    "mixed",
    "recommend",
  ),
  nearStation: fc.boolean(),
});

describe("G8: junk input never throws", () => {
  it("never throws: any junk scenario returns ok, or invalid with a known coded issue", () => {
    fc.assert(
      fc.property(junkScenario, (junk) => {
        const result = evaluate(input(junk));
        if (result.status === "invalid") {
          expect(result.issues.length).toBeGreaterThan(0);
          for (const i of result.issues) {
            expect(CODES).toContain(i.code);
            expect(i.message.length).toBeGreaterThan(0);
          }
        } else {
          expect(result.status).toBe("ok");
        }
      }),
      { numRuns: 300 },
    );
  });

  it("a plot with fewer than 3 corners is invalid with PLOT_TOO_FEW_CORNERS", () => {
    fc.assert(
      fc.property(fc.array(junkPoint, { maxLength: 2 }), (plotLocal) => {
        const r = evaluate(input({ plotLocal }));
        expect(r.status).toBe("invalid");
        if (r.status === "invalid")
          expect(r.issues.map((i) => i.code)).toContain("PLOT_TOO_FEW_CORNERS");
      }),
    );
  });

  it("a corner that is not a finite number is invalid, never ok", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(Number.NaN, Infinity, -Infinity),
        fc.integer({ min: 0, max: 3 }),
        fc.integer({ min: 0, max: 1 }),
        (bad, corner, axis) => {
          const plotLocal = SQUARE.map((p, i) =>
            i === corner ? ((axis === 0 ? [bad, p[1]] : [p[0], bad]) as Vec2) : p,
          );
          expect(evaluate(input({ plotLocal })).status).toBe("invalid");
        },
      ),
    );
  });

  it("over 100 corners is invalid with PLOT_TOO_MANY_CORNERS and a message naming the limit", () => {
    const plotLocal = Array.from({ length: 101 }, (_, i): Vec2 => {
      const a = (i / 101) * 2 * Math.PI;
      return [40 * Math.cos(a), 40 * Math.sin(a)];
    });
    const r = evaluate(input({ plotLocal }));
    expect(r.status).toBe("invalid");
    if (r.status !== "invalid") return;
    const issue = r.issues.find((i) => i.code === "PLOT_TOO_MANY_CORNERS");
    expect(issue?.message).toContain("100");
  });

  it("exactly 100 corners is allowed", () => {
    const plotLocal = Array.from({ length: 100 }, (_, i): Vec2 => {
      const a = (i / 100) * 2 * Math.PI;
      return [40 * Math.cos(a), 40 * Math.sin(a)];
    });
    expect(evaluate(input({ plotLocal })).status).toBe("ok");
  });

  it("a bow-tie plot is invalid with PLOT_SELF_INTERSECTS and the AC4 message", () => {
    const r = evaluate(
      input({
        plotLocal: [
          [-20, -20],
          [20, 20],
          [20, -20],
          [-20, 20],
        ],
      }),
    );
    expect(r).toEqual({
      status: "invalid",
      issues: [{ code: "PLOT_SELF_INTERSECTS", message: "Plot edges cross; drag a corner to fix" }],
    });
  });

  it("a corner repeated on the same spot is PLOT_REPEATED_CORNER, not a crossing (Stage 9 E4)", () => {
    const r = evaluate(
      input({ plotLocal: [SQUARE[0], SQUARE[1], SQUARE[1], SQUARE[2], SQUARE[3]] as Vec2[] }),
    );
    expect(r).toEqual({
      status: "invalid",
      issues: [
        {
          code: "PLOT_REPEATED_CORNER",
          message: "Two corners are on the same spot; drag one apart",
        },
      ],
    });
  });

  it("a plot with coordinates beyond 10,000 km is PLOT_OUT_OF_RANGE, never a throw (Stage 9 A5)", () => {
    const side = 1e10;
    const r = evaluate(
      input({
        plotLocal: [
          [0, 0],
          [side, 0],
          [side, side],
          [0, side],
        ],
      }),
    );
    expect(r.status === "invalid" && r.issues.map((i) => i.code)).toEqual(["PLOT_OUT_OF_RANGE"]);
  });

  it("a missing, zero, negative or non-finite road width is ROAD_WIDTH_MISSING (AC6)", () => {
    for (const roadWidthM of [null, 0, -3, Number.NaN, Infinity]) {
      const r = evaluate(input({ roadWidthM }));
      expect(r.status).toBe("invalid");
      if (r.status === "invalid")
        expect(r.issues.map((i) => i.code)).toEqual(["ROAD_WIDTH_MISSING"]);
    }
  });
});

describe("zone notices (AC7)", () => {
  it("a zone without loaded rules gives ZONE_WHATIF", () => {
    const r = evaluate(input({ zoneIsWhatIf: true }));
    expect(r.status === "ok" && r.notices).toContain("ZONE_WHATIF");
  });

  it("outside the plan area gives OUTSIDE_PLAN_AREA, not ZONE_WHATIF", () => {
    const r = evaluate(input({ zoneIsWhatIf: true, outsidePlanArea: true }));
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.notices).toContain("OUTSIDE_PLAN_AREA");
    expect(r.notices).not.toContain("ZONE_WHATIF");
  });
});

describe("estimateRoadWidth (research R5: lanes × 3.5 m + 2 × 3.0 m, rounded)", () => {
  it.each([
    [1, 10],
    [2, 13],
    [3, 17],
    [4, 20],
    [6, 27],
  ])("%i lanes → %i m", (lanes, metres) => {
    expect(estimateRoadWidth(lanes)).toBe(metres);
  });
});

describe("suggestFrontage (FR-006: the edge nearest a mapped road)", () => {
  // Square edges: 0 south (y = −20), 1 east, 2 north, 3 west.
  it("picks the edge running alongside the road", () => {
    const road: Vec2[] = [
      [-100, 35],
      [100, 35],
    ];
    expect(suggestFrontage(SQUARE, [road])).toBe(2);
  });

  it("prefers the edge parallel to the road over one that only touches it at a corner", () => {
    // A road coming in diagonally to the south-west corner, then running along the west side.
    const road: Vec2[] = [
      [-60, -60],
      [-30, -25],
      [-30, 60],
    ];
    expect(suggestFrontage(SQUARE, [road])).toBe(3);
  });

  it("works for any corner order: the index refers to the plot as given", () => {
    const cw = [...SQUARE].reverse(); // edges: 0 north, 1 east, 2 south, 3 west
    const road: Vec2[] = [
      [35, -100],
      [35, 100],
    ];
    expect(suggestFrontage(cw, [road])).toBe(1);
  });

  it("scores each road on its own: two roads at an edge's two ends do not add up", () => {
    // Short lanes cutting the north edge's two corners; a real road 12 m off the west side.
    const nw: Vec2[] = [
      [-24, 20],
      [-20, 24],
    ];
    const ne: Vec2[] = [
      [20, 24],
      [24, 20],
    ];
    const west: Vec2[] = [
      [-32, -100],
      [-32, 100],
    ];
    expect(suggestFrontage(SQUARE, [nw, ne, west])).toBe(3);
  });

  it("returns -1 when there is no road", () => {
    expect(suggestFrontage(SQUARE, [])).toBe(-1);
    expect(suggestFrontage(SQUARE, [[[5, 5]]])).toBe(-1);
  });
});
