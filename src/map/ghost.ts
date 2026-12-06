// The "removed air" ghost (DESIGN §2, §13): only the air the law takes away is hatched, never the
// allowed volume. Over the setback strips (plot minus inset) the whole height is removed; over
// the inset, only the air between the envelope roof and the top of the block. Faces shared with
// the envelope (its roof and walls) are left out, so the envelope itself is never hatched.
// Local metres (x east, y north, z up); UVs in metres / HATCH_M so the hatch keeps its spacing.
import earcut from "earcut";
import { BufferGeometry, Float32BufferAttribute } from "three";
import { heightAt, type Envelope, type Vec2 } from "../domain/index.ts";

/** Hatch spacing on the ghost, metres. */
export const HATCH_M = 3;
/** Roof this close to the top of the block removes no air there. */
const EPS_M = 1e-3;
/** How far outside an edge to probe for a neighbouring part (as in the domain mesh builder). */
const PROBE_M = 1e-2;

class Builder {
  pos: number[] = [];
  uv: number[] = [];

  /** A flat triangle at height z. */
  tri(a: Vec2, b: Vec2, c: Vec2, z: number): void {
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], z);
      this.uv.push(p[0] / HATCH_M, p[1] / HATCH_M);
    }
  }

  /** A vertical quad over a → b, from za/zb up to top; `run` is the hatch u offset. */
  wall(a: Vec2, b: Vec2, za: number, zb: number, top: number, run: number): void {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [u0, u1] = [run / HATCH_M, (run + len) / HATCH_M];
    const quad: [Vec2, number, number][] = [
      [a, za, u0],
      [b, zb, u1],
      [b, top, u1],
      [a, za, u0],
      [b, top, u1],
      [a, top, u0],
    ];
    for (const [p, z, u] of quad) {
      this.pos.push(p[0], p[1], z);
      this.uv.push(u, z / HATCH_M);
    }
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2));
    return g;
  }
}

/** Earcut a polygon (outer ring + holes) into triangles of points. */
function triangulate(outer: readonly Vec2[], holes: readonly (readonly Vec2[])[] = []): Vec2[][] {
  const points = [...outer, ...holes.flat()];
  const holeIndex: number[] = [];
  let n = outer.length;
  for (const h of holes) {
    holeIndex.push(n);
    n += h.length;
  }
  const idx = earcut(points.flat(), holeIndex);
  const tris: Vec2[][] = [];
  for (let i = 0; i < idx.length; i += 3) {
    tris.push([idx[i], idx[i + 1], idx[i + 2]].map((k) => points[k as number] as Vec2));
  }
  return tris;
}

/** Even-odd point-in-polygon over several rings. */
function inside(rings: readonly (readonly Vec2[])[], [x, y]: Vec2): boolean {
  let hit = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i] as Vec2;
      const [xj, yj] = ring[j] as Vec2;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
  }
  return hit;
}

/** The flat plot at height z (earcut, so concave plots are right). */
export function plotFill(plot: readonly Vec2[], z: number): BufferGeometry {
  const b = new Builder();
  for (const [p, q, r] of triangulate(plot)) b.tri(p as Vec2, q as Vec2, r as Vec2, z);
  return b.geometry();
}

/** The removed air over the plot, up to `top` metres. */
export function ghostGeometry(plot: readonly Vec2[], env: Envelope, top: number): BufferGeometry {
  const b = new Builder();

  // (a) Setback strips: the plot's outer walls and a lid over plot minus inset.
  let run = 0;
  plot.forEach((p, i) => {
    const q = plot[(i + 1) % plot.length] as Vec2;
    b.wall(p, q, 0, 0, top, run);
    run += Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  for (const [p, q, r] of triangulate(plot, env.insetPolygon)) {
    b.tri(p as Vec2, q as Vec2, r as Vec2, top);
  }

  // (b) Over the inset: a prism from each roof triangle up to the top. Its lid, and its walls
  // where it faces a setback strip (above the envelope's own walls); never its floor (the roof).
  const footprint = env.parts.map((part) => part.ring);
  for (const part of env.parts) {
    const z = (p: Vec2) => (part.roof === "cap" ? (env.flatCapM ?? 0) : heightAt(env.plane, p));
    for (const [p, q, r] of triangulate(part.ring)) {
      if ([p, q, r].every((v) => z(v as Vec2) >= top - EPS_M)) continue;
      b.tri(p as Vec2, q as Vec2, r as Vec2, top);
    }
    part.ring.forEach((p, i) => {
      const q = part.ring[(i + 1) % part.ring.length] as Vec2;
      const [zp, zq] = [z(p), z(q)];
      if (zp >= top - EPS_M && zq >= top - EPS_M) return;
      // Skip edges shared with another part (outside of a CCW ring is to the right of p → q).
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const probe: Vec2 = [
        (p[0] + q[0]) / 2 + (PROBE_M * (q[1] - p[1])) / len,
        (p[1] + q[1]) / 2 - (PROBE_M * (q[0] - p[0])) / len,
      ];
      if (inside(footprint, probe)) return;
      b.wall(p, q, Math.min(zp, top), Math.min(zq, top), top, 0);
    });
  }
  return b.geometry();
}
