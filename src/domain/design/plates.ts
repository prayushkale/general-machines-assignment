// Floor-plate primitives shared by the three typologies (research R7), in local metres on the
// envelope's inset polygon. The sky plane is linear, so "distance from the frontage line" and
// "plane height" are interchangeable: a strip between two distances is a band between two heights.
import { EndType, inflatePathsD, JoinType } from "clipper2-ts";
import { fromPaths, intersect, PRECISION, subtract, toPaths, totalArea } from "../geometry/clip.ts";
import { halfPlaneAbove, heightAt, type Plane } from "../geometry/skyPlane.ts";
import type { Vec2 } from "../types.ts";

export type Rings = Vec2[][];

/** The part of `rings` where the plane allows at least `h`. */
export function above(rings: readonly (readonly Vec2[])[], plane: Plane, h: number): Rings {
  return intersect(rings, [halfPlaneAbove(plane, h)]);
}

/** The part of `rings` where the plane height lies in [lo, hi]. */
export function band(
  rings: readonly (readonly Vec2[])[],
  plane: Plane,
  lo: number,
  hi: number,
): Rings {
  return subtract(above(rings, plane, lo), [halfPlaneAbove(plane, hi)]);
}

/** Lowest plane height over a footprint: the plane is linear, so it is at a vertex. */
export function lowestPlane(rings: readonly (readonly Vec2[])[], plane: Plane): number {
  let min = Infinity;
  for (const ring of rings) for (const v of ring) min = Math.min(min, heightAt(plane, v));
  return min;
}

export function planeRange(rings: readonly (readonly Vec2[])[], plane: Plane): [number, number] {
  let [min, max] = [Infinity, -Infinity];
  for (const ring of rings) {
    for (const v of ring) {
      const h = heightAt(plane, v);
      [min, max] = [Math.min(min, h), Math.max(max, h)];
    }
  }
  return [min, max];
}

function offset(rings: readonly (readonly Vec2[])[], delta: number): Rings {
  return fromPaths(
    inflatePathsD(toPaths(rings), -delta, JoinType.Miter, EndType.Polygon, 2, PRECISION),
  );
}

const BISECT_STEPS = 18;

/** Uniform inward offset, found by bisection, so the area is at most `maxM2` (research R7). */
export function shrinkToArea(rings: Rings, maxM2: number): Rings {
  if (totalArea(rings) <= maxM2) return rings;
  if (maxM2 <= 0) return [];
  let lo = 0;
  let hi = Math.sqrt(totalArea(rings));
  let best: Rings = [];
  for (let i = 0; i < BISECT_STEPS; i++) {
    const mid = (lo + hi) / 2;
    const shrunk = offset(rings, mid);
    if (totalArea(shrunk) <= maxM2) {
      best = shrunk;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

/** podium = street-level floors (retail podium, parking); tower = the primary use above. */
export type Role = "podium" | "tower";

export interface MassingContext {
  /** The envelope's buildable footprint. */
  inset: Rings;
  /** The inset trimmed to the ground-coverage limit (open space): every floor lies inside it. */
  ground: Rings;
  plane: Plane;
  /** Highest allowed floor top besides the plane (just under 23 m for the low class). */
  capM: number;
  /** Floor-to-floor height of the primary use and the podium height, for sizing only. */
  f2fPrimaryM: number;
  podiumHeightM: number;
  gfaCapM2: number;
}

/** A typology proposes a footprint per floor; empty when nothing fits at that height. */
export interface Massing {
  plate(role: Role, topM: number): Rings;
}

/** `rings` if a floor topping out at `topM` stays under the plane and the cap, else empty. */
export function fits(rings: Rings, topM: number, ctx: MassingContext): Rings {
  return rings.length > 0 && topM <= Math.min(lowestPlane(rings, ctx.plane), ctx.capM) ? rings : [];
}

/** Number of candidate positions tried front to back (deterministic grid, research R7). */
export const CANDIDATES = 8;
