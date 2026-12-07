// The allowed space (US1-5; FR-014, FR-020, FR-021). Height plane BMA ข้อ 49: h ≤ 2 × (d + W),
// d = signed distance to the frontage line (TECH_RESEARCH §5, §7.1-A). G7 invariance is in
// evaluate.envelope.test.ts, through the public entry point that normalises corner order.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  L_PLOT,
  RECT_40x50,
  SQUARE_10,
  SQUARE_80,
  SQUARE_80_MIDPOINT,
  STEP_HALF_M,
  U_NOTCH_FRONT,
} from "../../../tests/fixtures/plots.ts";
import { starPlot } from "../../../tests/fixtures/randomPlots.ts";
import type { Vec2 } from "../types.ts";
import { PRECISION, subtract, totalArea } from "./clip.ts";
import { computeEnvelope, type Envelope } from "./envelope.ts";
import { buildEnvelopeMesh, type EnvelopeMesh } from "./envelopeMesh.ts";
import { ensureCcw, signedArea } from "./polygon.ts";
import { insetPerEdge } from "./setback.ts";
import { heightAt, skyPlane } from "./skyPlane.ts";

describe("sky plane (BMA ข้อ 49)", () => {
  // Road on edge 3, the west side x = −40; d grows eastwards.
  const plane = skyPlane(SQUARE_80, 3, 30);

  it("is 72 m at the street-side line 6 m in: 2 × (6 + 30) (SC-001)", () => {
    expect(heightAt(plane, [-34, 0])).toBeCloseTo(72, 9);
    expect(heightAt(plane, [-34, 33])).toBeCloseTo(72, 9);
  });

  it("is 208 m at the back line 74 m from the road: 2 × (74 + 30)", () => {
    expect(heightAt(plane, [34, -20])).toBeCloseTo(208, 9);
  });

  it("is 2W on the plot's road edge and falls below it behind the frontage line (stricter)", () => {
    expect(heightAt(plane, [-40, 10])).toBeCloseTo(60, 9);
    expect(heightAt(plane, [-45, 10])).toBeCloseTo(50, 9);
  });
});

function env(plot: readonly Vec2[], edge: number, w: number, cls: Envelope["class"]): Envelope {
  return computeEnvelope({ ccw: plot, frontageEdge: edge, roadWidthM: w, class: cls });
}

describe("high-class envelope (MR 33 ข้อ 4: 6 m all round)", () => {
  const e = env(SQUARE_80, 3, 30, "high");

  it("insets 6 m on every side: 4,624 m²", () => {
    expect(e.class).toBe("high");
    expect(e.setbacksM).toEqual([6, 6, 6, 6]);
    expect(e.insetAreaM2).toBeCloseTo(4_624, 2);
  });

  it("reads 72 m at the street-side line and 208 m at the back line", () => {
    expect(e.streetLineHeightM).toBeCloseTo(72, 6);
    expect(e.backLineHeightM).toBeCloseTo(208, 3);
    expect(e.flatCapM).toBeUndefined();
  });
});

describe("low-class envelope (BMA ข้อ 50, 54; under 23 m)", () => {
  // W = 8: road side 6 m from the centreline = 2 m from the edge; 3 m on the other sides.
  // Inset x 3…37 (34 m), y 2…47 (45 m) = 1,530 m². The plane reaches 23 m at y = 3.5.
  const e = env(RECT_40x50, 0, 8, "low");

  it("uses 2 m on the road side and 3 m elsewhere", () => {
    expect(e.setbacksM).toEqual([2, 3, 3, 3]);
    expect(e.insetAreaM2).toBeCloseTo(1_530, 2);
  });

  it("reads 20 m at the street-side line, flat at 23 m behind y = 3.5", () => {
    expect(e.streetLineHeightM).toBeCloseTo(20, 6);
    expect(e.flatCapM).toBe(23);
    expect(e.backLineHeightM).toBeCloseTo(23, 6);
  });

  it("splits the roof into a sloped part (34 × 1.5 = 51 m²) and a flat part (1,479 m²)", () => {
    const sloped = e.parts.filter((p) => p.roof === "plane");
    const flat = e.parts.filter((p) => p.roof === "cap");
    const area = (ps: typeof e.parts) => ps.reduce((s, p) => s + signedArea(p.ring), 0);
    expect(area(sloped)).toBeCloseTo(51, 2);
    expect(area(flat)).toBeCloseTo(1_479, 2);
  });

  it("caps the street-side height too when the plane starts above 23 m (W = 30)", () => {
    const wide = env(RECT_40x50, 0, 30, "low");
    expect(wide.streetLineHeightM).toBe(23);
    expect(wide.parts.every((p) => p.roof === "cap")).toBe(true);
  });
});

describe("no buildable area", () => {
  const e = env(SQUARE_10, 0, 30, "high");

  it("returns an empty inset, zero heights and an empty mesh", () => {
    expect(e.insetPolygon).toEqual([]);
    expect(e.parts).toEqual([]);
    expect(e.insetAreaM2).toBe(0);
    expect(e.backLineHeightM).toBe(0);
    expect(e.mesh.positions).toHaveLength(0);
    expect(e.mesh.indices).toHaveLength(0);
  });
});

/** Roof area seen from above: walls are vertical, so they project to zero area. */
function projectedArea({ positions, indices }: EnvelopeMesh): number {
  let sum = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const xy = (corner: number): Vec2 => {
      const v = indices[t + corner] as number;
      return [positions[3 * v] as number, positions[3 * v + 1] as number];
    };
    const [[ax, ay], [bx, by], [cx, cy]] = [xy(0), xy(1), xy(2)];
    sum += Math.abs((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)) / 2;
  }
  return sum;
}

describe("envelope mesh (earcut roof + vertical walls)", () => {
  it("high-class square: roof covers the 4,624 m² inset, heights 0 to 208 m", () => {
    const e = env(SQUARE_80, 3, 30, "high");
    expect(projectedArea(e.mesh)).toBeCloseTo(4_624, 1);
    const zs = Array.from(e.mesh.positions).filter((_, i) => i % 3 === 2);
    expect(Math.min(...zs)).toBeCloseTo(0, 6);
    expect(Math.max(...zs)).toBeCloseTo(208, 3);
  });

  it("L-plot (W = 20, road edge 0): roof area equals the 384 m² inset", () => {
    const e = env(L_PLOT, 0, 20, "high");
    expect(e.insetAreaM2).toBeCloseTo(384, 2);
    expect(projectedArea(e.mesh)).toBeCloseTo(e.insetAreaM2, 1);
  });

  it("adds no wall along the crease between the sloped and flat roof", () => {
    const e = env(RECT_40x50, 0, 8, "low");
    const { positions, indices } = buildEnvelopeMesh(e.parts, e.plane, e.flatCapM);
    const onCrease = (k: number) => Math.abs((positions[3 * k + 1] as number) - 3.5) < 1e-3;
    for (let t = 0; t < indices.length; t += 3) {
      const tri = [indices[t], indices[t + 1], indices[t + 2]] as number[];
      expect(tri.every(onCrease)).toBe(false);
    }
  });
});

/**
 * Area noise from Clipper rounding every corner to its 10^-PRECISION m grid: each rounded
 * boundary moves at most half a grid diagonal (≈ 0.71 grid units), so comparing two rounded
 * insets of one plot can differ by a strip about 2 grid units wide along the plot's perimeter.
 * Measured over 2M random cases (PK-74): at most 0.4 of this bound.
 */
function clipperAreaTolerance(plot: readonly Vec2[]): number {
  const perimeter = plot.reduce((sum, [ax, ay], i) => {
    const [bx, by] = plot[(i + 1) % plot.length] as Vec2;
    return sum + Math.hypot(bx - ax, by - ay);
  }, 0);
  return 2 * perimeter * 10 ** -PRECISION;
}

/**
 * PK-74 counterexample (seed 942239845): edge 0's setback grows by 4.5e-7 m, under Clipper's
 * 1e-6 m grid, and the rounded inset comes out 6.6e-6 m² larger. Rounding noise, not a
 * geometry bug: the old fixed 1e-6 m² tolerance was tighter than the grid allows.
 */
const PK74_SUB_PRECISION_EXTRA: [Vec2[], number[], number[]] = [
  [
    [8.178597973810787, 12.574201174737826],
    [-6.081404691037079, 13.7119115],
    [-14.982406148450053, -0.7262960848621008],
    [2.3623355674906183, -14.812811031892927],
    [15, -3.67394039744206e-15],
  ],
  [0.15835037968565321, 0, 0, 0, 0, 0, 0, 0, 0],
  [4.525317489206815e-7, 0, 0, 0, 0, 0, 0, 0, 0],
];

describe("envelope invariants (property, ≥ 20 random plots)", () => {
  it("stays inside the plot, never below 0 m and never above the cap", () => {
    fc.assert(
      fc.property(
        starPlot,
        fc.nat(),
        fc.double({ min: 1, max: 40, noNaN: true }),
        fc.constantFrom<Envelope["class"]>("high", "low"),
        (raw, edgeSeed, w, cls) => {
          const plot = ensureCcw(raw).points;
          const e = env(plot, edgeSeed % plot.length, w, cls);
          expect(e.insetAreaM2).toBeLessThanOrEqual(signedArea(plot) + 1e-6);
          for (const part of e.parts) {
            for (const p of part.ring) {
              const h = part.roof === "cap" ? (e.flatCapM as number) : heightAt(e.plane, p);
              // Clipper keeps 6 decimals (clip.ts PRECISION); the plane rises 2 m per metre.
              expect(h).toBeGreaterThanOrEqual(-1e-5);
              if (e.flatCapM !== undefined) expect(h).toBeLessThanOrEqual(e.flatCapM + 1e-5);
            }
          }
        },
      ),
      { numRuns: 40 },
    );
  });

  it("flat cap parts sit where the plane is at or above the cap (cap roofs never exceed it)", () => {
    fc.assert(
      fc.property(starPlot, fc.nat(), fc.double({ min: 1, max: 40, noNaN: true }), (raw, s, w) => {
        const plot = ensureCcw(raw).points;
        const e = env(plot, s % plot.length, w, "low");
        for (const part of e.parts.filter((p) => p.roof === "cap")) {
          for (const v of part.ring) {
            expect(heightAt(e.plane, v)).toBeGreaterThanOrEqual((e.flatCapM as number) - 1e-5);
          }
        }
      }),
      { numRuns: 40 },
    );
  });

  it("roof area seen from above equals the inset area", () => {
    fc.assert(
      fc.property(
        starPlot,
        fc.nat(),
        fc.double({ min: 1, max: 40, noNaN: true }),
        fc.constantFrom<Envelope["class"]>("high", "low"),
        (raw, s, w, cls) => {
          const plot = ensureCcw(raw).points;
          const e = env(plot, s % plot.length, w, cls);
          // Float32 positions: allow a relative 1e-4.
          expect(Math.abs(projectedArea(e.mesh) - e.insetAreaM2)).toBeLessThanOrEqual(
            1e-4 * Math.max(1, e.insetAreaM2),
          );
        },
      ),
      { numRuns: 30 },
    );
  });

  it("larger setbacks never add area: the new inset lies inside the old one", () => {
    fc.assert(
      fc.property(
        starPlot,
        fc.array(fc.double({ min: 0, max: 6, noNaN: true }), { minLength: 9, maxLength: 9 }),
        fc.array(fc.double({ min: 0, max: 4, noNaN: true }), { minLength: 9, maxLength: 9 }),
        (raw, base, extra) => {
          const plot = ensureCcw(raw).points;
          const small = plot.map((_, i) => base[i] as number);
          const large = small.map((o, i) => o + (extra[i] as number));
          const before = insetPerEdge(plot, small);
          const after = insetPerEdge(plot, large);
          const tolerance = clipperAreaTolerance(plot);
          expect(totalArea(after)).toBeLessThanOrEqual(totalArea(before) + tolerance);
          expect(totalArea(subtract(after, before))).toBeLessThanOrEqual(tolerance);
        },
      ),
      { numRuns: 30, examples: [PK74_SUB_PRECISION_EXTRA] },
    );
  });
});

describe("edge-case plots (hand-computed)", () => {
  it("0.5 m edge: 6 m all round keeps x 6…34, y 6…44 plus a 8 × 0.5 m lip = 1,068 m²", () => {
    // Edge 2 (y = 50, x 20…40) removes y > 44 for x 14…46 (square ends reach 6 m past (20, 50));
    // edge 4 (y = 50.5, x 0…20) removes only y > 44.5 for x ≤ 26; the 0.5 m edge's band (x 14…26)
    // adds nothing new. Kept: 28 × 38 = 1,064 m² + the lip x 6…14, y 44…44.5 = 4 m².
    const e = env(STEP_HALF_M, 0, 30, "high");
    expect(e.insetPolygon).toHaveLength(1);
    expect(e.insetAreaM2).toBeCloseTo(1_068, 2);
    expect(e.streetLineHeightM).toBeCloseTo(72, 6);
    // Highest corner: the lip's back edge, d = 44.5 → 2 × (44.5 + 30) = 149 m.
    expect(e.backLineHeightM).toBeCloseTo(149, 3);
  });

  it("collinear midpoint is accepted and changes nothing: same envelope as the plain square", () => {
    // The extra corner splits the south edge; offsets and the plane (from the west edge) agree.
    const plain = env(SQUARE_80, 3, 30, "high");
    const split = env(SQUARE_80_MIDPOINT, 4, 30, "high");
    expect(split.insetAreaM2).toBeCloseTo(plain.insetAreaM2, 2);
    expect(split.streetLineHeightM).toBeCloseTo(72, 6);
    expect(split.backLineHeightM).toBeCloseTo(208, 3);
  });

  it("U with the frontage at the bottom of the notch: arms behind the line are cut at h = 0", () => {
    // Frontage (40, 10) → (20, 10), W = 20: inward normal (0, −1), d = 10 − y,
    // h = 2 × (10 − y + 20) = 60 − 2y, so h = 0 at y = 30 (d = −20). 6 m all round leaves each arm
    // x 6…14 or 46…54, y 6…34 (the frontage band x 14…46, y 4…16 clears the base between them);
    // the plane keeps y < 30: 2 parts of 8 × 24 = 192 m², 384 m² in all.
    const e = env(U_NOTCH_FRONT, 4, 20, "high");
    expect(e.insetPolygon).toHaveLength(2);
    expect(e.insetAreaM2).toBeCloseTo(384, 2);
    // Street-side line: 2 × (6 + 20) = 52 m; highest roof at y = 6: 60 − 12 = 48 m.
    expect(e.streetLineHeightM).toBeCloseTo(52, 6);
    expect(e.backLineHeightM).toBeCloseTo(48, 3);
    for (const [x, y] of e.insetPolygon.flat()) {
      expect(y).toBeLessThanOrEqual(30 + 1e-4);
      expect(heightAt(e.plane, [x, y])).toBeGreaterThanOrEqual(-1e-5);
    }
  });
});

describe("contract: corners must be counter-clockwise", () => {
  it("rejects a clockwise ring (the sky plane would slope the wrong way)", () => {
    const cw = [...SQUARE_80].reverse();
    expect(() => env(cw, 0, 30, "high")).toThrow(/counter-clockwise/);
  });
});
