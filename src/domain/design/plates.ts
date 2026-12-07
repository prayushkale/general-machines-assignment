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

/**
 * The part of `rings` where the plane allows at most `h` (toward the street). Cuts against the
 * exact half-plane rather than subtracting `above(rings, plane, h)` so Clipper rounding on slanted
 * edges never turns the back half into an interior hole (PK-95 review C1).
 */
export function below(rings: readonly (readonly Vec2[])[], plane: Plane, h: number): Rings {
  if (h === -Infinity) return [];
  if (h === Infinity) return rings.map((r) => [...r]);
  return subtract(rings, [halfPlaneAbove(plane, h)]);
}

/** The part of `rings` where the plane height lies in [lo, hi]. */
export function band(
  rings: readonly (readonly Vec2[])[],
  plane: Plane,
  lo: number,
  hi: number,
): Rings {
  return below(above(rings, plane, lo), plane, hi);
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
  /** d(area)/d(offset): minus the perimeter. */
  slope: number;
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

/** Model-guided steps per search before the plain Newton / secant / midpoint steps take over. */
const MODEL_STEPS = 2;

/**
 * Where the area should reach `aim`, from a model of area against offset distance (NaN when
 * there is none). The area of an inward miter offset is quadratic in the distance until an edge
 * vanishes, and its slope is minus the perimeter, so: between `lo` and `hi`, the cubic through
 * both areas and both slopes; past `lo` alone, the quadratic with `lo`'s slope and the curvature
 * from the nearest shallower sample.
 */
function modelled(samples: readonly Sample[], lo: Sample, hi: Sample | undefined, aim: number) {
  if (hi) {
    const h = hi.d - lo.d;
    const at = (t: number) => {
      const [t2, t3] = [t * t, t * t * t];
      return (
        (2 * t3 - 3 * t2 + 1) * lo.area +
        (t3 - 2 * t2 + t) * h * lo.slope +
        (-2 * t3 + 3 * t2) * hi.area +
        (t3 - t2) * h * hi.slope
      );
    };
    // lo is over the aim and hi under it, so the cubic crosses it in between.
    let [a, b] = [0, 1];
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (at(m) > aim) a = m;
      else b = m;
    }
    return lo.d + ((a + b) / 2) * h;
  }
  let prev: Sample | undefined;
  for (const s of samples) if (s.d < lo.d && (!prev || s.d > prev.d)) prev = s;
  if (!prev) return NaN;
  const k = (lo.slope - prev.slope) / (2 * (lo.d - prev.d));
  const c = lo.area - aim;
  if (!(k > 1e-12)) return lo.d - c / lo.slope;
  const disc = lo.slope * lo.slope - 4 * k * c;
  return disc < 0 ? NaN : lo.d + (-lo.slope - Math.sqrt(disc)) / (2 * k);
}

/**
 * Uniform inward offset with area in [maxM2 − 0.25, maxM2] (research R7). Each call keeps its
 * offsets per rings object, and the parking search shrinks the same rings to many targets: the
 * first steps solve a model fitted to the known offsets around the target and usually land inside
 * the window in one clipper call (contract G11). Otherwise area falls with the offset at about
 * the perimeter's rate, so Newton steps from the nearest offset still too large converge in a few
 * calls; a secant or midpoint step inside the bracket takes over when a step leaves it (concave
 * corners, parts that vanish).
 */
export function shrinkToArea(rings: Rings, maxM2: number): Rings {
  const full = totalArea(rings);
  if (full <= maxM2) return rings;
  if (maxM2 <= 0) return [];
  let known = sampled.get(rings);
  if (!known) {
    known = [{ d: 0, area: full, slope: -perimeter(rings), rings }];
    sampled.set(rings, known);
  }
  const samples = known;
  const take = (d: number): Sample => {
    const out = offset(rings, d);
    const s = { d, area: totalArea(out), slope: -perimeter(out), rings: out };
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
    const inBracket = (x: number) => x > lo.d && (!hi || x < hi.d);
    let d = step < MODEL_STEPS ? modelled(samples, lo, hi, aim) : NaN;
    if (!inBracket(d)) {
      const p = -lo.slope;
      d = p > 0 ? lo.d + (lo.area - aim) / p : NaN;
    }
    if (hi && !inBracket(d)) {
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

/**
 * `core` (the floor above) grown outward inside `container` until the area is in
 * [maxM2 − 0.25, maxM2] (PK-75): a floor that holds no more than it needs and still carries the
 * floor above. `core` inside `container` alone when that is already larger; `container` when it is
 * not larger than `maxM2`; a plain `shrinkToArea` when `core` misses `container`. Area rises with
 * the growth distance: each step extrapolates from the last two samples below the target (Newton
 * on the perimeter for the first); once one overshoots, or the area stays flat, a secant inside
 * the bracket, bisecting when it hugs one end or two steps in a row overshoot.
 */
export function growToArea(core: Rings, container: Rings, maxM2: number): Rings {
  const full = totalArea(container);
  if (full <= maxM2) return container;
  const base = intersect(core, container);
  const baseArea = totalArea(base);
  if (baseArea === 0) return shrinkToArea(container, maxM2);
  if (baseArea >= maxM2 - SHORT_BY_M2) return base;
  type At = { d: number; area: number; rings: Rings };
  const take = (d: number): At => {
    const rings = intersect(offset(base, -d), container);
    return { d, area: totalArea(rings), rings };
  };
  // Grown by the container's diagonal, `base` (inside it) covers all of it: a finite bracket, so a
  // container in parts, where the area stays flat while the growth crosses the gap, still ends.
  const xs = container.flat().map((v) => v[0]);
  const ys = container.flat().map((v) => v[1]);
  const span = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const aim = maxM2 - AIM_UNDER_M2;
  let lo: At = { d: 0, area: baseArea, rings: base };
  let prev: At | undefined;
  let hi: At = { d: span + 1, area: full, rings: container };
  let overs = 0; // steps in a row that overshot: a secant pinned at one end, so bisect
  for (let step = 0; step < MAX_STEPS; step++) {
    if (maxM2 - lo.area <= SHORT_BY_M2) return lo.rings;
    const rate = prev ? (lo.area - prev.area) / (lo.d - prev.d) : perimeter(lo.rings);
    // NaN on a flat stretch (the growth crossing a gap): the bracket's secant then.
    let d = rate > 0 ? lo.d + (aim - lo.area) / rate : NaN;
    if (overs > 0 || !(d < hi.d)) {
      d = lo.d + ((hi.d - lo.d) * (aim - lo.area)) / (hi.area - lo.area);
      const t = (d - lo.d) / (hi.d - lo.d);
      if (!(t > 0.02 && t < 0.98) || overs >= 2) d = (lo.d + hi.d) / 2;
    }
    const s = take(d);
    if (s.area > maxM2) [hi, overs] = [s, overs + 1];
    else [prev, lo, overs] = [lo, s, 0];
  }
  return lo.rings;
}

export interface PlateSlice {
  /** The back half (farthest from the street), area in [maxM2 − SHORT_BY_M2, maxM2] when possible. */
  back: Rings;
  /** The front half (toward the street), cut by the exact same half-plane so it never has a hole. */
  front: Rings;
  /** The cut height `h`: `back = above(rings, plane, h)`, `front = below(rings, plane, h)`. */
  h: number;
}

/**
 * Split `rings` by a line parallel to the frontage so the back part (farthest from the street,
 * where the plane allows most) has area in [maxM2 − 0.25, maxM2] (PK-90, PK-95). Both halves are
 * cut against the same infinite half-plane so slanted plot edges never produce an interior hole.
 * The plane is linear, so the area falls steadily as the cut moves back: regula falsi (Illinois)
 * between the plate's lowest and highest plane heights.
 */
export function slicePlate(rings: Rings, plane: Plane, maxM2: number): PlateSlice {
  const full = totalArea(rings);
  if (full <= maxM2) return { back: rings, front: [], h: -Infinity };
  if (maxM2 <= 0) return { back: [], front: rings, h: Infinity };
  const aim = maxM2 - AIM_UNDER_M2;
  let [lo, hi] = planeRange(rings, plane);
  let [fLo, fHi] = [full - aim, -aim];
  let best: Rings = [];
  let bestH = Infinity;
  let side = 0;
  for (let step = 0; step < MAX_STEPS; step++) {
    let h = (lo * fHi - hi * fLo) / (fHi - fLo);
    if (!(h > lo && h < hi)) h = (lo + hi) / 2;
    const cut = above(rings, plane, h);
    const area = totalArea(cut);
    if (area > maxM2) {
      [lo, fLo] = [h, area - aim];
      if (side === 1) fHi /= 2;
      side = 1;
      continue;
    }
    best = cut;
    bestH = h;
    if (maxM2 - area <= SHORT_BY_M2) break;
    [hi, fHi] = [h, area - aim];
    if (side === -1) fLo /= 2;
    side = -1;
  }
  if (best.length === 0) return { back: [], front: rings, h: Infinity };
  return { back: best, front: below(rings, plane, bestH), h: bestH };
}

/**
 * The part of `rings` farthest from the street (where the plane allows most) with area in
 * [maxM2 − 0.25, maxM2], cut by a line parallel to the frontage (PK-90).
 */
export function sliceToArea(rings: Rings, plane: Plane, maxM2: number): Rings {
  return slicePlate(rings, plane, maxM2).back;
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
