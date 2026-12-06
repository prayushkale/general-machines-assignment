// Shared plot fixtures in local metres (x east, y north). Hand-computed answers live in the tests.
import type { Vec2 } from "../../src/domain/types.ts";

/**
 * TECH_RESEARCH §7.1-B L-plot: a 40 m square minus its 20 m north-east quarter, CCW.
 * Edges: 0 y = 0, 1 x = 40, 2 y = 20 (reflex corner at (20, 20)), 3 x = 20, 4 y = 40, 5 x = 0.
 */
export const L_PLOT: readonly Vec2[] = [
  [0, 0],
  [40, 0],
  [40, 20],
  [20, 20],
  [20, 40],
  [0, 40],
];

/** Ratchadamri benchmark shape: 80 m × 80 m about the origin; edge 3 (west, corner 3 → 0) is the road. */
export const SQUARE_80: readonly Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];

/** 10 m × 10 m: too small for 6 m setbacks on every side. */
export const SQUARE_10: readonly Vec2[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

/** 40 m frontage (edge 0, y = 0) × 50 m deep, for the low-rise envelope on a narrow road. */
export const RECT_40x50: readonly Vec2[] = [
  [0, 0],
  [40, 0],
  [40, 50],
  [0, 50],
];

/** Same corners, new start corner, reversed order, rotated by `theta` and moved by (tx, ty). */
export function transformPlot(
  points: readonly Vec2[],
  frontageEdge: number,
  opts: { start: number; reverse: boolean; theta: number; tx: number; ty: number },
): { points: Vec2[]; frontageEdge: number } {
  const n = points.length;
  const k = ((opts.start % n) + n) % n;
  let pts: Vec2[] = points.map((_, i) => points[(i + k) % n] as Vec2);
  let edge = (((frontageEdge - k) % n) + n) % n;
  if (opts.reverse) {
    pts = [...pts].reverse();
    // Reversing p0…p(n−1) turns edge i into edge n − 2 − i (mod n).
    edge = (((n - 2 - edge) % n) + n) % n;
  }
  const c = Math.cos(opts.theta);
  const s = Math.sin(opts.theta);
  return {
    points: pts.map(([x, y]) => [c * x - s * y + opts.tx, s * x + c * y + opts.ty] as const),
    frontageEdge: edge,
  };
}
