// Height plane, BMA ข้อ 49 (FR-014; TECH_RESEARCH §5 step 3, §7.1-A): h(p) ≤ 2 × (d(p) + W),
// with d the signed distance from the infinite frontage line, positive on the plot side.
// Corners are CCW, so the plot lies left of the frontage edge. Linear in x, y: one plane.
import type { Vec2 } from "../types.ts";

/** h(x, y) = a·x + b·y + c, in metres. */
export interface Plane {
  a: number;
  b: number;
  c: number;
}

export function skyPlane(ccw: readonly Vec2[], frontageEdge: number, roadWidthM: number): Plane {
  const [ax, ay] = ccw[frontageEdge] as Vec2;
  const [bx, by] = ccw[(frontageEdge + 1) % ccw.length] as Vec2;
  const len = Math.hypot(bx - ax, by - ay);
  // Left-hand unit normal of the edge: points into a CCW plot.
  const nx = -(by - ay) / len;
  const ny = (bx - ax) / len;
  return { a: 2 * nx, b: 2 * ny, c: 2 * (roadWidthM - (nx * ax + ny * ay)) };
}

export function heightAt(plane: Plane, [x, y]: Vec2): number {
  return plane.a * x + plane.b * y + plane.c;
}

/** Far beyond any plot (local metres about the plot centroid). */
const FAR_M = 100_000;

/** The half-plane where h ≥ `level`, as a large CCW square. The plane must not be flat. */
export function halfPlaneAbove(plane: Plane, level: number): Vec2[] {
  const g2 = plane.a * plane.a + plane.b * plane.b;
  const g = Math.sqrt(g2);
  const k = (level - plane.c) / g2;
  const [px, py] = [plane.a * k, plane.b * k]; // on the line h = level
  const [ux, uy] = [plane.a / g, plane.b / g]; // uphill
  const [tx, ty] = [-uy, ux]; // along the line
  return [
    [px - FAR_M * tx, py - FAR_M * ty],
    [px - FAR_M * tx + FAR_M * ux, py - FAR_M * ty + FAR_M * uy],
    [px + FAR_M * tx + FAR_M * ux, py + FAR_M * ty + FAR_M * uy],
    [px + FAR_M * tx, py + FAR_M * ty],
  ];
}
