// Envelope mesh (TECH_RESEARCH §5 step 4): the roof is planar per part, so earcut triangles lifted
// to the roof are exact. Walls are vertical quads from the ground to the roof edge. Local metres,
// z up; the map shell converts to Mercator.
import earcut from "earcut";
import type { Vec2 } from "../types.ts";
import { containsPoint } from "./clip.ts";
import type { EnvelopePart } from "./envelope.ts";
import { heightAt, type Plane } from "./skyPlane.ts";

export interface EnvelopeMesh {
  /** x, y, z per vertex, metres. */
  positions: Float32Array;
  /** Three vertex indices per triangle. */
  indices: Uint32Array;
}

const ON_LINE_M = 1e-4;
/** How far outside an edge to probe for a neighbouring part. */
const PROBE_M = 1e-2;

export function buildEnvelopeMesh(
  parts: readonly EnvelopePart[],
  plane: Plane,
  flatCapM?: number,
): EnvelopeMesh {
  const footprint = parts.map((p) => p.ring);
  const positions: number[] = [];
  const indices: number[] = [];

  for (const { ring, roof } of parts) {
    const z = (p: Vec2) => (roof === "cap" ? (flatCapM as number) : heightAt(plane, p));
    const onCrease = (p: Vec2) =>
      flatCapM !== undefined && Math.abs(heightAt(plane, p) - flatCapM) < ON_LINE_M;

    const base = positions.length / 3;
    for (const p of ring) positions.push(p[0], p[1], z(p));
    for (const i of earcut(ring.flat())) indices.push(base + i);

    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length] as Vec2;
      // The crease between sloped and flat roof is inside the volume when another part continues
      // beyond it (CCW ring: outside is to the right of a → b), so it gets no wall.
      if (onCrease(a) && onCrease(b)) {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const mid: Vec2 = [
          (a[0] + b[0]) / 2 + (PROBE_M * (b[1] - a[1])) / len,
          (a[1] + b[1]) / 2 - (PROBE_M * (b[0] - a[0])) / len,
        ];
        if (containsPoint(footprint, mid)) return;
      }
      const w = positions.length / 3;
      positions.push(a[0], a[1], 0, b[0], b[1], 0, b[0], b[1], z(b), a[0], a[1], z(a));
      indices.push(w, w + 1, w + 2, w, w + 2, w + 3);
    });
  }

  return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}
