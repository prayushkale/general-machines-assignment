// G6: per-edge setbacks (TECH_RESEARCH §7.1-B, research R4). A point is buildable only if it is
// at least each edge's offset from that edge's segment. Hand-computed answers, not the formula re-run.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { L_PLOT, SQUARE_10, SQUARE_80 } from "../../../tests/fixtures/plots.ts";
import { starPlot } from "../../../tests/fixtures/randomPlots.ts";
import type { Vec2 } from "../types.ts";
import { ensureCcw } from "./polygon.ts";
import { containsPoint, totalArea } from "./clip.ts";
import { insetPerEdge } from "./setback.ts";

describe("G6: L-plot fixture (contracts/domain-api.md)", () => {
  it("6 m on every edge leaves 384 m² (28 × 28 − 20 × 20)", () => {
    const inset = insetPerEdge(L_PLOT, [6, 6, 6, 6, 6, 6]);
    expect(totalArea(inset)).toBeCloseTo(384, 2);
  });

  it("2 m on the x = 20 edge, 6 m elsewhere, leaves 416 m² (224 + 96 + 96)", () => {
    const inset = insetPerEdge(L_PLOT, [6, 6, 6, 2, 6, 6]);
    expect(totalArea(inset)).toBeCloseTo(416, 2);
  });

  it("excludes (17.5, 20.5): only 2.55 m from the end of the 6 m edge y = 20", () => {
    const inset = insetPerEdge(L_PLOT, [6, 6, 6, 2, 6, 6]);
    expect(containsPoint(inset, [17.5, 20.5])).toBe(false);
  });

  it("keeps (17, 30): 3 m from the 2 m edge and far from the rest", () => {
    const inset = insetPerEdge(L_PLOT, [6, 6, 6, 2, 6, 6]);
    expect(containsPoint(inset, [17, 30])).toBe(true);
  });
});

describe("high and low class offsets", () => {
  it("high class, 6 m all round on the 80 m square: 68 × 68 = 4,624 m² (MR 33 ข้อ 4)", () => {
    const inset = insetPerEdge(SQUARE_80, [6, 6, 6, 6]);
    expect(totalArea(inset)).toBeCloseTo(4_624, 2);
    expect(containsPoint(inset, [-33.5, 0])).toBe(true);
    expect(containsPoint(inset, [-34.5, 0])).toBe(false);
  });

  it("low class on the 80 m square, W = 30: 2 m road side, 3 m elsewhere (BMA ข้อ 50, 54): 75 × 74", () => {
    // Road on edge 3 (west): x from −38 to 37, y from −37 to 37.
    const inset = insetPerEdge(SQUARE_80, [3, 3, 3, 2]);
    expect(totalArea(inset)).toBeCloseTo(75 * 74, 2);
  });

  it("returns an empty inset when the setbacks consume the plot", () => {
    const inset = insetPerEdge(SQUARE_10, [6, 6, 6, 6]);
    expect(inset).toEqual([]);
    expect(totalArea(inset)).toBe(0);
  });

  it("returns every part when the setbacks split the plot in two", () => {
    // A 4 m waist joins two 20 m squares; 3 m offsets close the waist.
    const dumbbell: Vec2[] = [
      [0, 0],
      [20, 0],
      [20, 8],
      [30, 8],
      [30, 0],
      [50, 0],
      [50, 20],
      [30, 20],
      [30, 12],
      [20, 12],
      [20, 20],
      [0, 20],
    ];
    const inset = insetPerEdge(dumbbell, Array<number>(12).fill(3));
    expect(inset).toHaveLength(2);
    expect(totalArea(inset)).toBeCloseTo(2 * 14 * 14, 2);
  });
});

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

describe("never lenient (property, ≥ 20 random plots)", () => {
  it("every point along the inset's edges keeps each edge's own offset", () => {
    fc.assert(
      fc.property(
        starPlot,
        fc.array(fc.double({ min: 1, max: 6, noNaN: true }), { minLength: 9, maxLength: 9 }),
        (raw, offsetPool) => {
          const plot = ensureCcw(raw).points;
          const offsets = plot.map((_, i) => offsetPool[i] as number);
          for (const ring of insetPerEdge(plot, offsets)) {
            for (let j = 0; j < ring.length; j++) {
              const p = ring[j] as Vec2;
              const q = ring[(j + 1) % ring.length] as Vec2;
              for (const t of [0, 0.25, 0.5, 0.75]) {
                const s: Vec2 = [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
                plot.forEach((a, i) => {
                  const b = plot[(i + 1) % plot.length] as Vec2;
                  expect(distToSegment(s, a, b)).toBeGreaterThanOrEqual(
                    (offsets[i] as number) - 1e-3,
                  );
                });
              }
            }
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
