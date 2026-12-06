// Polygon basics on local metres: area, winding, simplicity, Thai land units (FR-004).
import type { LngLat, RaiNganWah, Vec2 } from "../types.ts";
import { toLocal } from "./projection.ts";

/** Shoelace area: positive for counter-clockwise corners. */
export function signedArea(points: readonly Vec2[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i] as Vec2;
    const [x2, y2] = points[(i + 1) % points.length] as Vec2;
    twice += x1 * y2 - x2 * y1;
  }
  return twice / 2;
}

/** Counter-clockwise copy of the corners; `reversed` tells the caller to remap edge indices. */
export function ensureCcw(points: readonly Vec2[]): { points: readonly Vec2[]; reversed: boolean } {
  return signedArea(points) < 0
    ? { points: [...points].reverse(), reversed: true }
    : { points, reversed: false };
}

const cross = (o: Vec2, a: Vec2, b: Vec2) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

function onSegment(p: Vec2, a: Vec2, b: Vec2): boolean {
  return (
    Math.min(a[0], b[0]) <= p[0] &&
    p[0] <= Math.max(a[0], b[0]) &&
    Math.min(a[1], b[1]) <= p[1] &&
    p[1] <= Math.max(a[1], b[1])
  );
}

function segmentsTouch(a: Vec2, b: Vec2, c: Vec2, d: Vec2): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  return (
    (d1 === 0 && onSegment(a, c, d)) ||
    (d2 === 0 && onSegment(b, c, d)) ||
    (d3 === 0 && onSegment(c, a, b)) ||
    (d4 === 0 && onSegment(d, a, b))
  );
}

/** True when no two edges cross or touch, apart from neighbours sharing their corner. */
export function isSimple(points: readonly Vec2[]): boolean {
  const n = points.length;
  if (n < 3) return false;
  const at = (i: number) => points[i % n] as Vec2;
  for (let i = 0; i < n; i++) {
    const a = at(i);
    const b = at(i + 1);
    if (a[0] === b[0] && a[1] === b[1]) return false;
    for (let j = i + 1; j < n; j++) {
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (adjacent) continue;
      if (segmentsTouch(a, b, at(j), at(j + 1))) return false;
    }
  }
  return true;
}

/** 1 rai = 400 wah (1,600 m²), 1 ngan = 100 wah (400 m²), 1 wah = 4 m²; rounded to whole wah. */
export function toRaiNganWah(areaM2: number): RaiNganWah {
  const totalWah = Math.round(areaM2 / 4);
  return {
    rai: Math.floor(totalWah / 400),
    ngan: Math.floor((totalWah % 400) / 100),
    wah: totalWah % 100,
  };
}

export function plotArea(plot: readonly LngLat[]): { m2: number } & RaiNganWah {
  const m2 = Math.abs(signedArea(toLocal(plot).local));
  return { m2, ...toRaiNganWah(m2) };
}
