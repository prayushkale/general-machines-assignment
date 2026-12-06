// Story 2 through the public entry point: AC1 (Ratchadamri 72 m / 208 m), AC2 (L follows the
// outline), AC5 (no buildable area) and G7 (corner order, start, translation, rotation).
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { L_PLOT, SQUARE_10, SQUARE_80, transformPlot } from "../../tests/fixtures/plots.ts";
import { starPlot } from "../../tests/fixtures/randomPlots.ts";
import { containsPoint } from "./geometry/clip.ts";
import {
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  type Envelope,
  type EvaluationInput,
  type Vec2,
} from "./index.ts";

function input(
  plotLocal: readonly Vec2[],
  frontageEdge: number,
  roadWidthM: number,
): EvaluationInput {
  return {
    plotLocal,
    frontageEdge,
    roadWidthM,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  };
}

function ok(i: EvaluationInput) {
  const r = evaluate(i);
  if (r.status !== "ok") throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r;
}

/** Straight-line distance from p to the segment a–b. */
function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)),
  );
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** The L-shaped preset: an 80 m square minus its 40 m north-east quarter, road on the south. */
const L_80: Vec2[] = L_PLOT.map(([x, y]) => [2 * x, 2 * y] as const);

describe("AC1: Ratchadamri benchmark envelope", () => {
  const { envelope, notices } = ok(input(SQUARE_80, 3, 30));

  it("is the high class, inset 6 m on all sides", () => {
    expect(envelope.class).toBe("high");
    expect(envelope.setbacksM).toEqual([6, 6, 6, 6]);
    expect(envelope.insetAreaM2).toBeCloseTo(4_624, 2);
  });

  it("reads 72 m at the street-side line and 208 m at the back line", () => {
    expect(envelope.streetLineHeightM).toBeCloseTo(72, 6);
    expect(envelope.backLineHeightM).toBeCloseTo(208, 3);
    expect(notices).not.toContain("NO_BUILDABLE_AREA");
  });
});

describe("AC2: L-shaped preset follows the L", () => {
  // Inset (6…74)² minus the notch [34, 80]² = 68² − 40² = 3,024 m². Road on y = 0, W = 20.
  const { envelope } = ok(input(L_80, 0, 20));

  it("keeps the L shape inset by 6 m", () => {
    expect(envelope.insetPolygon).toHaveLength(1);
    expect(envelope.insetAreaM2).toBeCloseTo(3_024, 2);
  });

  it("slopes from 52 m at the street-side line to 188 m at the back (2 × (74 + 20))", () => {
    expect(envelope.streetLineHeightM).toBeCloseTo(52, 6);
    expect(envelope.backLineHeightM).toBeCloseTo(188, 3);
  });

  it("has no spikes: every inset corner keeps 6 m from every plot edge segment", () => {
    for (const v of envelope.insetPolygon.flat()) {
      L_80.forEach((a, i) => {
        const b = L_80[(i + 1) % L_80.length] as Vec2;
        expect(distToSegment(v, a, b)).toBeGreaterThanOrEqual(6 - 1e-3);
      });
    }
  });

  it("is one ring with exactly 6 corners: (6,6) (74,6) (74,34) (34,34) (34,74) (6,74)", () => {
    // Clipper may keep straight-through points where two bands meet (e.g. (46, 34) on y = 34);
    // they are not corners, so drop them before counting.
    const ring = envelope.insetPolygon[0] as Vec2[];
    const turns = ring.filter((v, i) => {
      const p = ring[(i + ring.length - 1) % ring.length] as Vec2;
      const q = ring[(i + 1) % ring.length] as Vec2;
      return Math.abs((v[0] - p[0]) * (q[1] - v[1]) - (v[1] - p[1]) * (q[0] - v[0])) > 1e-6;
    });
    const key = ([x, y]: Vec2) => `${x.toFixed(3)},${y.toFixed(3)}`;
    expect(turns.map(key).sort()).toEqual(
      (
        [
          [6, 6],
          [74, 6],
          [74, 34],
          [34, 34],
          [34, 74],
          [6, 74],
        ] as Vec2[]
      )
        .map(key)
        .sort(),
    );
  });

  it("keeps the notch empty: (50, 50) is outside the plot, (37, 37) is 3 m from the reflex edges", () => {
    expect(containsPoint(envelope.insetPolygon, [50, 50])).toBe(false);
    expect(containsPoint(envelope.insetPolygon, [37, 37])).toBe(false);
    expect(containsPoint(envelope.insetPolygon, [30, 30])).toBe(true);
  });
});

describe("class follows the limits (TECH_RESEARCH §7.1-C)", () => {
  it("uses the low class when the road is under 10 m (MR 33 ข้อ 2 fails)", () => {
    const { envelope } = ok(input(SQUARE_80, 3, 8));
    expect(envelope.class).toBe("low");
    expect(envelope.flatCapM).toBe(23);
  });
});

describe("AC5: setbacks leave no buildable area", () => {
  // Low class (frontage < 12 m): 3 m on each side > 5 m of width.
  const NARROW_5x10: Vec2[] = [
    [0, 0],
    [5, 0],
    [5, 10],
    [0, 10],
  ];
  // 12 m frontage, W = 30: MR 33 ข้อ 2 passes, but 4 m depth < 6 + 6 (high) and < 2 + 3 (low).
  const SHALLOW_12x4: Vec2[] = [
    [0, 0],
    [12, 0],
    [12, 4],
    [0, 4],
  ];

  it.each([
    ["low class, 5 m × 10 m: two 3 m sides leave no width", NARROW_5x10, 4],
    ["high allowed, 12 m × 4 m: neither class leaves any depth", SHALLOW_12x4, 30],
  ] as const)("%s: limits still shown, empty envelope, NO_BUILDABLE_AREA", (_n, plot, w) => {
    const r = ok(input(plot, 0, w));
    expect(r.limits.length).toBeGreaterThan(0);
    expect(r.envelope.insetPolygon).toEqual([]);
    expect(r.notices).toContain("NO_BUILDABLE_AREA");
  });

  it("a 10 m × 10 m plot is low class (frontage < 12 m) and keeps 4 m × 5 m (BMA ข้อ 50, 54)", () => {
    const r = ok(input(SQUARE_10, 0, 30));
    expect(r.envelope.class).toBe("low");
    expect(r.envelope.insetAreaM2).toBeCloseTo(20, 2);
    expect(r.notices).not.toContain("NO_BUILDABLE_AREA");
  });
});

describe("low-rise fallback when the 6 m inset is empty (TECH_RESEARCH §5 step 6, §7.1-C)", () => {
  // 12 m frontage, W = 30: high allowed, but 10 m depth < 6 + 6. A low-rise design (< 23 m,
  // < 10,000 m²) needs only 2 m on the road side (BMA ข้อ 50) and 3 m elsewhere (ข้อ 54):
  // x 3…9, y 2…7 = 6 × 5 = 30 m².
  const HIGH_12x10: Vec2[] = [
    [0, 0],
    [12, 0],
    [12, 10],
    [0, 10],
  ];

  it("uses the low class and keeps 30 m², with no NO_BUILDABLE_AREA notice", () => {
    const r = ok(input(HIGH_12x10, 0, 30));
    expect(r.envelope.class).toBe("low");
    expect(r.envelope.setbacksM).toEqual([2, 3, 3, 3]);
    expect(r.envelope.insetAreaM2).toBeCloseTo(30, 2);
    expect(r.envelope.flatCapM).toBe(23);
    expect(r.notices).not.toContain("NO_BUILDABLE_AREA");
  });

  it("the rules table agrees with the drawn envelope: low-rise rows, and the class row says why", () => {
    const r = ok(input(HIGH_12x10, 0, 30));
    const row = (key: string) => r.limits.find((l) => l.key === key);
    expect(row("building-class")?.pass).toBe(false);
    expect(row("building-class")?.permitted).toBe("Low-rise only");
    expect(row("building-class")?.note).toMatch(/6 m setbacks leave no buildable area/);
    expect(row("setback")?.ruleId).toBe("setback-low");
    expect(row("height-plane")?.op).toBe("<");
    expect(row("height-plane")?.permitted).toBe(23);
  });

  it("keeps the high-rise rows when both classes leave nothing (nothing to fall back to)", () => {
    const r = ok(
      input(
        [
          [0, 0],
          [12, 0],
          [12, 4],
          [0, 4],
        ],
        0,
        30,
      ),
    );
    expect(r.envelope.class).toBe("high");
    expect(r.limits.find((l) => l.key === "building-class")?.pass).toBe(true);
    expect(r.notices).toContain("NO_BUILDABLE_AREA");
  });
});

describe("G7: envelope invariant under corner order, start, translation and rotation", () => {
  const summary = (e: Envelope) => ({
    class: e.class,
    area: e.insetAreaM2,
    street: e.streetLineHeightM,
    back: e.backLineHeightM,
    parts: e.insetPolygon.length,
  });

  it.each([
    ["Ratchadamri square", SQUARE_80, 3, 30],
    ["L-shaped preset", L_80, 0, 20],
    ["L on a narrow road (low class)", L_80, 0, 8],
  ] as const)("%s", (_name, plot, edge, w) => {
    const base = summary(ok(input(plot, edge, w)).envelope);
    fc.assert(
      fc.property(
        fc.nat({ max: plot.length - 1 }),
        fc.boolean(),
        fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
        fc.double({ min: -500, max: 500, noNaN: true }),
        fc.double({ min: -500, max: 500, noNaN: true }),
        (start, reverse, theta, tx, ty) => {
          const t = transformPlot(plot, edge, { start, reverse, theta, tx, ty });
          const got = summary(ok(input(t.points, t.frontageEdge, w)).envelope);
          expect(got.class).toBe(base.class);
          expect(got.parts).toBe(base.parts);
          expect(got.area).toBeCloseTo(base.area, 1);
          expect(got.street).toBeCloseTo(base.street, 6);
          expect(got.back).toBeCloseTo(base.back, 2);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("random star-shaped plots (≥ 20)", () => {
    fc.assert(
      fc.property(
        starPlot,
        fc.nat(),
        fc.double({ min: 4, max: 40, noNaN: true }),
        fc.nat(),
        fc.boolean(),
        fc.double({ min: -Math.PI, max: Math.PI, noNaN: true }),
        (plot, edgeSeed, w, start, reverse, theta) => {
          const edge = edgeSeed % plot.length;
          const base = summary(ok(input(plot, edge, w)).envelope);
          const t = transformPlot(plot, edge, { start, reverse, theta, tx: 250, ty: -120 });
          const got = summary(ok(input(t.points, t.frontageEdge, w)).envelope);
          expect(got.class).toBe(base.class);
          expect(got.parts).toBe(base.parts);
          expect(got.area).toBeCloseTo(base.area, 1);
          expect(got.street).toBeCloseTo(base.street, 6);
          expect(got.back).toBeCloseTo(base.back, 2);
        },
      ),
      { numRuns: 30 },
    );
  });
});
