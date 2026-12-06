// Per-edge setbacks (FR-020, research R4, TECH_RESEARCH §5 step 2 and §7.1-B).
// Each edge removes a square-ended band of its own width around the edge segment, so every kept
// point is at least that edge's offset from it: never lenient at inside corners, slightly strict
// at corners (a square, not a quarter circle). Equal offsets reduce to the mitred inset.
import { differenceD, EndType, FillRule, inflatePathsD, JoinType, unionD } from "clipper2-ts";
import type { Vec2 } from "../types.ts";
import { containsPoint, fromPaths, PRECISION, toPaths, totalArea } from "./clip.ts";

/**
 * The plot less every edge's band. `offsets[i]` is the setback for edge i (corner i → i + 1),
 * in metres. Returns zero, one or several CCW parts.
 */
export function insetPerEdge(ccw: readonly Vec2[], offsets: readonly number[]): Vec2[][] {
  const bands = ccw.flatMap((a, i) => {
    const offset = offsets[i] ?? 0;
    if (offset <= 0) return [];
    const b = ccw[(i + 1) % ccw.length] as Vec2;
    return inflatePathsD(toPaths([[a, b]]), offset, JoinType.Miter, EndType.Square, 2, PRECISION);
  });
  const removed = unionD(bands, FillRule.NonZero, PRECISION);
  return fromPaths(differenceD(toPaths([ccw]), removed, FillRule.NonZero, PRECISION));
}

export const insetArea = totalArea;
export const insetContains = containsPoint;
