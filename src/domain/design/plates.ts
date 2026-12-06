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

/** A result may fall short of the target by at most this (m²). */
export const SHORT_BY_M2 = 0.25;
/** Steps aim this far under the target, so they land inside [target − SHORT_BY_M2, target]. */
const AIM_UNDER_M2 = 0.1;
const MAX_STEPS = 40;

interface Sample {
  d: number;
  area: number;
  rings: Rings;
}

/** Offsets already computed per rings object: the parking search shrinks the same basement and
 * plates to many targets. Keyed by identity; rings are built fresh per evaluate(), so a result
 * never depends on an earlier call. */
const sampled = new WeakMap<Rings, Sample[]>();

function perimeter(rings: Rings): number {
  let sum = 0;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i] as Vec2;
      const [bx, by] = ring[(i + 1) % ring.length] as Vec2;
      sum += Math.hypot(bx - ax, by - ay);
    }
  }
  return sum;
}

/**
 * Uniform inward offset with area in [maxM2 − 0.25, maxM2] (research R7). Area falls with the
 * offset at about the perimeter's rate, so Newton steps from the nearest offset still too large
 * converge in a few clipper calls; a secant or midpoint step inside the bracket takes over when
 * a step leaves it (concave corners, parts that vanish).
 */
export function shrinkToArea(rings: Rings, maxM2: number): Rings {
  const full = totalArea(rings);
  if (full <= maxM2) return rings;
  if (maxM2 <= 0) return [];
  let known = sampled.get(rings);
  if (!known) {
    known = [{ d: 0, area: full, rings }];
    sampled.set(rings, known);
  }
  const samples = known;
  const take = (d: number): Sample => {
    const out = offset(rings, d);
    const s = { d, area: totalArea(out), rings: out };
    samples.push(s);
    return s;
  };

  // lo: the deepest offset still over the target; hi: the shallowest one at or under it.
  let lo = samples[0] as Sample;
  let hi: Sample | undefined;
  for (const s of samples) {
    if (s.area > maxM2) {
      if (s.d > lo.d) lo = s;
    } else if (!hi || s.d < hi.d) hi = s;
  }
  const aim = maxM2 - AIM_UNDER_M2;
  for (let step = 0; step < MAX_STEPS; step++) {
    if (hi && maxM2 - hi.area <= SHORT_BY_M2) return hi.rings;
    const p = perimeter(lo.rings);
    let d = p > 0 ? lo.d + (lo.area - aim) / p : NaN;
    if (hi && !(d > lo.d && d < hi.d)) {
      d = lo.d + ((hi.d - lo.d) * (lo.area - aim)) / (lo.area - hi.area);
      // A secant that hugs one end converges slowly: bisect then.
      const t = (d - lo.d) / (hi.d - lo.d);
      if (!(t > 0.02 && t < 0.98)) d = (lo.d + hi.d) / 2;
    } else if (!hi && !(d > lo.d)) {
      d = lo.d + Math.sqrt(full);
    }
    const s = take(d);
    if (s.area > maxM2) lo = s;
    else hi = s;
  }
  return hi?.rings ?? [];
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
