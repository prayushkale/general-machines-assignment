// PK-104 AC2: the envelope geometry each geometric cut governs, highlighted when its row is
// hovered, and the centroid the leader line points at.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  type Envelope,
  type Vec2,
} from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { highlightGeometry, isHighlightKey, type Highlight } from "./highlight.ts";

type P3 = [number, number, number];

function evaluated(plotLocal: Vec2[], roadWidthM: number): OkEvaluation {
  return evaluate({
    plotLocal,
    frontageEdge: 0,
    roadWidthM,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  }) as OkEvaluation;
}

const square = (m: number): Vec2[] => [
  [0, 0],
  [m, 0],
  [m, m],
  [0, m],
];

function must(h: Highlight | null): Highlight {
  if (!h) throw new Error("expected a highlight");
  return h;
}

/** Each triangle of a soup: three [x, y, z] corners. */
function triangles(positions: Float32Array): [P3, P3, P3][] {
  const v = (j: number): P3 => [positions[j] ?? 0, positions[j + 1] ?? 0, positions[j + 2] ?? 0];
  const out: [P3, P3, P3][] = [];
  for (let i = 0; i + 8 < positions.length; i += 9) out.push([v(i), v(i + 3), v(i + 6)]);
  return out;
}

/** Unit normal z of a triangle (0 = vertical, 1 = flat). */
function normalZ([a, b, c]: [P3, P3, P3]): number {
  const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  return Math.abs(nz) / Math.hypot(nx, ny, nz);
}

function planArea(positions: Float32Array): number {
  return triangles(positions).reduce(
    (sum, [a, b, c]) =>
      sum + Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2,
    0,
  );
}

describe("isHighlightKey", () => {
  it("is true only for the four cuts that shape the envelope (AC1, AC4)", () => {
    for (const k of ["setback", "height-plane", "floor-area", "open-space"]) {
      expect(isHighlightKey(k)).toBe(true);
    }
    for (const k of ["road-frontage", "use-in-zone", "building-class", "far-bonus", "permeable"]) {
      expect(isHighlightKey(k)).toBe(false);
    }
  });
});

describe("highlightGeometry (high-rise, 80 m square on a 30 m road)", () => {
  const r = evaluated(square(80), 30);
  const env: Envelope = r.envelope;
  const plot = r.plot.ccwLocal;

  it("setback: only the envelope's vertical walls, centroid inside the plot above ground", () => {
    const h = must(highlightGeometry(plot, env, "setback"));
    const tris = triangles(h.positions);
    expect(tris.length).toBeGreaterThan(0);
    for (const t of tris) expect(normalZ(t)).toBeLessThan(0.01);
    const [x, y, z] = h.centroid;
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(80);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(80);
    expect(z).toBeGreaterThan(0);
  });

  it("height-plane: only the sloped roof (neither flat nor vertical)", () => {
    const tris = triangles(must(highlightGeometry(plot, env, "height-plane")).positions);
    expect(tris.length).toBeGreaterThan(0);
    for (const t of tris) {
      const nz = normalZ(t);
      expect(nz).toBeGreaterThan(0.01);
      expect(nz).toBeLessThan(0.999);
    }
  });

  it("floor-area: the top of the envelope (no flat cap on a high-rise plot)", () => {
    const h = must(highlightGeometry(plot, env, "floor-area"));
    const tris = triangles(h.positions);
    expect(tris.length).toBeGreaterThan(0);
    for (const t of tris) expect(normalZ(t)).toBeGreaterThan(0.01);
    expect(planArea(h.positions)).toBeCloseTo(env.insetAreaM2, 0);
  });

  it("open-space: the ground strip of plot minus the buildable footprint", () => {
    const h = must(highlightGeometry(plot, env, "open-space"));
    for (const t of triangles(h.positions)) for (const p of t) expect(p[2]).toBeLessThan(0.5);
    expect(planArea(h.positions)).toBeCloseTo(80 * 80 - env.insetAreaM2, 0);
    expect(h.centroid[2]).toBeLessThan(0.5);
  });
});

describe("highlightGeometry (low-rise: flat cap)", () => {
  // 8 m road: high-rise is not allowed, so the envelope is capped flat under 23 m.
  const r = evaluated(square(40), 8);

  it("floor-area: the flat cap only, at the cap height", () => {
    const cap = r.envelope.flatCapM;
    if (cap === undefined) throw new Error("expected a flat cap");
    const tris = triangles(
      must(highlightGeometry(r.plot.ccwLocal, r.envelope, "floor-area")).positions,
    );
    expect(tris.length).toBeGreaterThan(0);
    for (const t of tris) {
      expect(normalZ(t)).toBeGreaterThan(0.999);
      for (const p of t) expect(p[2]).toBeCloseTo(cap, 3);
    }
  });
});

describe("highlightGeometry (no buildable area)", () => {
  // 12 m × 4 m: setbacks leave nothing, so the setback is the whole plot on the ground.
  const shallow: Vec2[] = [
    [0, 0],
    [12, 0],
    [12, 4],
    [0, 4],
  ];
  const r = evaluated(shallow, 30);

  it("setback falls back to the whole plot on the ground", () => {
    const h = must(highlightGeometry(r.plot.ccwLocal, r.envelope, "setback"));
    expect(planArea(h.positions)).toBeCloseTo(48, 3);
  });

  it("height-plane and floor-area have nothing to show", () => {
    expect(highlightGeometry(r.plot.ccwLocal, r.envelope, "height-plane")).toBeNull();
    expect(highlightGeometry(r.plot.ccwLocal, r.envelope, "floor-area")).toBeNull();
  });
});
