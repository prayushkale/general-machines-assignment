// PK-104 (DESIGN §2 "The Carve"): the envelope geometry each geometric cut governs, lit in
// --limit red while its cut row is hovered, and the centroid the row's leader line points at.
// Faces are told apart by their normal: the envelope mesh (envelopeMesh.ts) is roof triangles
// per part plus vertical walls, with no floor. Local metres (x east, y north, z up).
import earcut from "earcut";
import type { Envelope, LimitKey, Vec2 } from "../domain/index.ts";

/** The cuts that shape the envelope; every other row (tests, To settle) has no face. */
export type HighlightKey = Extract<
  LimitKey,
  "setback" | "height-plane" | "floor-area" | "open-space"
>;

const KEYS: ReadonlySet<string> = new Set<HighlightKey>([
  "setback",
  "height-plane",
  "floor-area",
  "open-space",
]);

export const isHighlightKey = (key: string): key is HighlightKey => KEYS.has(key);

export interface Highlight {
  /** Triangle soup: x, y, z per corner, 9 numbers per triangle. */
  positions: Float32Array;
  /** Area-weighted centroid, where the leader line lands. */
  centroid: [number, number, number];
}

/** Ground highlights sit just above the plot fill and hatch (0.02 m) so they never z-fight. */
const GROUND_Z = 0.04;
const VERTICAL = 0.01;
const FLAT = 0.999;

type P3 = [number, number, number];
type FaceKind = "wall" | "slope" | "flat";

function kindOf(a: P3, b: P3, c: P3): FaceKind {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const nx = u[1] * v[2] - u[2] * v[1];
  const ny = u[2] * v[0] - u[0] * v[2];
  const nz = u[0] * v[1] - u[1] * v[0];
  const k = Math.abs(nz) / Math.max(1e-12, Math.hypot(nx, ny, nz));
  return k < VERTICAL ? "wall" : k > FLAT ? "flat" : "slope";
}

/** The envelope mesh's triangles, each with its face kind. */
function meshTriangles(env: Envelope): { tri: [P3, P3, P3]; kind: FaceKind }[] {
  const { positions: pos, indices } = env.mesh;
  const at = (i: number): P3 => [pos[i * 3] ?? 0, pos[i * 3 + 1] ?? 0, pos[i * 3 + 2] ?? 0];
  const out: { tri: [P3, P3, P3]; kind: FaceKind }[] = [];
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const tri: [P3, P3, P3] = [
      at(indices[i] ?? 0),
      at(indices[i + 1] ?? 0),
      at(indices[i + 2] ?? 0),
    ];
    out.push({ tri, kind: kindOf(...tri) });
  }
  return out;
}

/** Ground triangles over `outer` minus `holes`, at GROUND_Z. */
function ground(outer: readonly Vec2[], holes: readonly (readonly Vec2[])[]): [P3, P3, P3][] {
  const points = [...outer, ...holes.flat()];
  const holeIndex: number[] = [];
  let n = outer.length;
  for (const h of holes) {
    holeIndex.push(n);
    n += h.length;
  }
  const idx = earcut(points.flat(), holeIndex);
  const out: [P3, P3, P3][] = [];
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const p = (k: number): P3 => {
      const v = points[idx[i + k] ?? 0] as Vec2;
      return [v[0], v[1], GROUND_Z];
    };
    out.push([p(0), p(1), p(2)]);
  }
  return out;
}

/** Triangle area in 3D (walls have no plan area, so the centroid weighs true areas). */
function area([a, b, c]: [P3, P3, P3]): number {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  return (
    Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2
  );
}

function toHighlight(tris: readonly [P3, P3, P3][]): Highlight | null {
  if (tris.length === 0) return null;
  const positions = new Float32Array(tris.length * 9);
  let total = 0;
  const c: P3 = [0, 0, 0];
  tris.forEach((t, i) => {
    const w = area(t);
    total += w;
    t.forEach((p, k) => {
      positions.set(p, i * 9 + k * 3);
      for (let d = 0; d < 3; d++) c[d as 0 | 1 | 2] += (w * p[d as 0 | 1 | 2]) / 3;
    });
  });
  if (total <= 0) return null;
  return { positions, centroid: [c[0] / total, c[1] / total, c[2] / total] };
}

/**
 * What a cut governs: setback → the envelope's walls (the whole plot on the ground when the
 * setbacks leave nothing); height-plane → the sloped roof; floor-area → the flat cap, or the
 * envelope's top where there is no cap (high-rise); open-space → the ground strip of plot minus
 * the buildable footprint. Null when the cut has no geometry on this plot.
 */
export function highlightGeometry(
  plot: readonly Vec2[],
  env: Envelope,
  key: HighlightKey,
): Highlight | null {
  const faces = meshTriangles(env);
  const of = (...kinds: FaceKind[]) =>
    faces.filter((f) => kinds.includes(f.kind)).map((f) => f.tri);
  switch (key) {
    case "setback":
      return toHighlight(env.insetPolygon.length === 0 ? ground(plot, []) : of("wall"));
    case "height-plane":
      return toHighlight(of("slope"));
    case "floor-area": {
      const cap = of("flat");
      return toHighlight(cap.length > 0 ? cap : of("slope"));
    }
    case "open-space":
      return toHighlight(ground(plot, env.insetPolygon));
  }
}
