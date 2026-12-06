// The allowed space (US1-5; FR-014, FR-020, FR-021). Height plane BMA ข้อ 49: h ≤ 2 × (d + W),
// d = signed distance to the frontage line (TECH_RESEARCH §5, §7.1-A). G7 invariance is in
// evaluate.envelope.test.ts, through the public entry point that normalises corner order.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { RECT_40x50, SQUARE_10, SQUARE_80 } from "../../../tests/fixtures/plots.ts";
import { starPlot } from "../../../tests/fixtures/randomPlots.ts";
import type { Vec2 } from "../types.ts";
import { computeEnvelope, type Envelope } from "./envelope.ts";
import { buildEnvelopeMesh } from "./envelopeMesh.ts";
import { ensureCcw, signedArea } from "./polygon.ts";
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

describe("envelope mesh (earcut roof + vertical walls)", () => {
  it("high-class square: 2 roof triangles and 4 walls, heights 0 to 208 m", () => {
    const { positions, indices } = env(SQUARE_80, 3, 30, "high").mesh;
    expect(indices.length / 3).toBe(2 + 4 * 2);
    const zs = Array.from(positions).filter((_, i) => i % 3 === 2);
    expect(Math.min(...zs)).toBeCloseTo(0, 6);
    expect(Math.max(...zs)).toBeCloseTo(208, 3);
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
});
