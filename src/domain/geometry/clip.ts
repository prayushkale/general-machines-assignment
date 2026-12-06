// Thin wrapper over clipper2-ts: our Vec2 rings in, CCW Vec2 rings out (research R12).
import { differenceD, FillRule, intersectD, unionD, type PathsD } from "clipper2-ts";
import type { Vec2 } from "../types.ts";
import { ensureCcw, signedArea } from "./polygon.ts";

/** Decimal places Clipper keeps: 6 → micrometres, far below survey accuracy. */
export const PRECISION = 6;
/** Parts smaller than this are rounding slivers, not buildable space. */
const SLIVER_M2 = 1e-4;

export function toPaths(rings: readonly (readonly Vec2[])[]): PathsD {
  return rings.map((ring) => ring.map(([x, y]) => ({ x, y })));
}

/**
 * Clipper output as CCW rings, slivers dropped. Inputs here never produce holes: the area cut
 * away always touches the plot boundary, so every ring is an outer ring.
 */
export function fromPaths(paths: PathsD): Vec2[][] {
  return paths
    .map((path) => path.map((p): Vec2 => [p.x, p.y]))
    .filter((ring) => Math.abs(signedArea(ring)) > SLIVER_M2)
    .map((ring) => [...ensureCcw(ring).points]);
}

export function intersect(
  a: readonly (readonly Vec2[])[],
  b: readonly (readonly Vec2[])[],
): Vec2[][] {
  return fromPaths(intersectD(toPaths(a), toPaths(b), FillRule.NonZero, PRECISION));
}

export function subtract(
  a: readonly (readonly Vec2[])[],
  b: readonly (readonly Vec2[])[],
): Vec2[][] {
  return fromPaths(differenceD(toPaths(a), toPaths(b), FillRule.NonZero, PRECISION));
}

export function union(rings: readonly (readonly Vec2[])[]): Vec2[][] {
  return fromPaths(unionD(toPaths(rings), FillRule.NonZero, PRECISION));
}

export function totalArea(rings: readonly (readonly Vec2[])[]): number {
  return rings.reduce((sum, ring) => sum + signedArea(ring), 0);
}

/** Even-odd ray test: inside any ring. Points exactly on an edge may go either way. */
export function containsPoint(rings: readonly (readonly Vec2[])[], [px, py]: Vec2): boolean {
  return rings.some((ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i] as Vec2;
      const [xj, yj] = ring[j] as Vec2;
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  });
}
