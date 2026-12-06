// FR-006: suggest the plot edge that faces a mapped road. Pure; the shell projects roads to the
// plot's local metres and drops far-away ones first.
import type { Vec2 } from "../types.ts";

function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Distance from `p` to the nearest segment of any road line. */
export function distToRoads(p: Vec2, roads: readonly (readonly Vec2[])[]): number {
  let best = Infinity;
  for (const line of roads) {
    for (let i = 0; i + 1 < line.length; i++) {
      best = Math.min(best, distToSegment(p, line[i] as Vec2, line[i + 1] as Vec2));
    }
  }
  return best;
}

/**
 * The index of the edge (corner i → i + 1, in the order given) whose two ends and midpoint sit,
 * on average, closest to one road line: an edge running alongside a road beats one that only
 * touches it at a corner. Each line is scored on its own, so two lanes at an edge's two ends do
 * not add up to a road. −1 when no line has a segment.
 */
export function suggestFrontage(
  plotLocal: readonly Vec2[],
  roadsLocal: readonly (readonly Vec2[])[],
): number {
  const n = plotLocal.length;
  let best = -1;
  let bestScore = Infinity;
  for (let i = 0; i < n; i++) {
    const a = plotLocal[i] as Vec2;
    const b = plotLocal[(i + 1) % n] as Vec2;
    const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const line of roadsLocal) {
      const one = [line];
      const score = (distToRoads(a, one) + distToRoads(mid, one) + distToRoads(b, one)) / 3;
      if (score < bestScore) [best, bestScore] = [i, score];
    }
  }
  return best;
}
