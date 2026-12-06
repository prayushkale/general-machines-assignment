// Story 2 through the public entry point: AC1 (Ratchadamri 72 m / 208 m), AC2 (L follows the
// outline), AC5 (no buildable area) and G7 (corner order, start, translation, rotation).
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { L_PLOT, SQUARE_10, SQUARE_80, transformPlot } from "../../tests/fixtures/plots.ts";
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

  it("has no spikes: every inset corner lies inside the plot's bounding box less 6 m", () => {
    for (const [x, y] of envelope.insetPolygon.flat()) {
      expect(x).toBeGreaterThanOrEqual(6 - 1e-3);
      expect(x).toBeLessThanOrEqual(74 + 1e-3);
      expect(y).toBeGreaterThanOrEqual(6 - 1e-3);
      expect(y).toBeLessThanOrEqual(74 + 1e-3);
    }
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
  // High class: 12 m frontage passes MR 33 ข้อ 2, but 10 m depth < 6 + 6.
  const HIGH_12x10: Vec2[] = [
    [0, 0],
    [12, 0],
    [12, 10],
    [0, 10],
  ];
  // Low class (frontage < 12 m): 3 m on each side > 5 m of width.
  const NARROW_5x10: Vec2[] = [
    [0, 0],
    [5, 0],
    [5, 10],
    [0, 10],
  ];

  it.each([
    ["high class, 12 m × 10 m", HIGH_12x10, "high"],
    ["low class, 5 m × 10 m: two 3 m sides leave no width", NARROW_5x10, "low"],
  ] as const)("%s: limits still shown, empty envelope, NO_BUILDABLE_AREA", (_n, plot, cls) => {
    const r = ok(input(plot, 0, cls === "high" ? 30 : 4));
    expect(r.envelope.class).toBe(cls);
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
});
