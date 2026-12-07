// shrinkToArea (research R7): a uniform inward offset whose area is just under the target. These
// pin its behaviour while its search changes for speed (contract G11).
import { describe, expect, it } from "vitest";
import { subtract, totalArea } from "../geometry/clip.ts";
import type { Vec2 } from "../types.ts";
import { growToArea, shrinkToArea } from "./plates.ts";

const square = (s: number, x0 = 0): Vec2[] => [
  [x0, 0],
  [x0 + s, 0],
  [x0 + s, s],
  [x0, s],
];
const L_SHAPE: Vec2[] = [
  [0, 0],
  [40, 0],
  [40, 15],
  [15, 15],
  [15, 40],
  [0, 40],
];
const GON_100: Vec2[] = Array.from({ length: 100 }, (_, i) => {
  const a = (2 * Math.PI * i) / 100;
  const r = 45 + 2 * Math.sin(7 * a);
  return [r * Math.cos(a), r * Math.sin(a)];
});

/** Below the target by at most this (the old 18-step bisection was within ~0.1 m²). */
const TOLERANCE_M2 = 0.5;

describe("shrinkToArea", () => {
  const shapes: [string, Vec2[][]][] = [
    ["square", [square(80)]],
    ["L-shape", [L_SHAPE]],
    ["100-corner outline", [GON_100]],
    ["two parts", [square(20), square(30, 50)]],
  ];

  it.each(shapes)("%s: lands just under each target, inside the original", (_, rings) => {
    const full = totalArea(rings);
    for (const share of [0.99, 0.9, 0.6, 0.3, 0.05]) {
      const target = full * share;
      const out = shrinkToArea(rings, target);
      const area = totalArea(out);
      expect(area, String(share)).toBeLessThanOrEqual(target);
      expect(area, String(share)).toBeGreaterThan(target - TOLERANCE_M2);
      expect(totalArea(subtract(out, rings))).toBeLessThan(1e-6);
    }
  });

  it("returns the rings unchanged when they already fit", () => {
    const rings = [square(10)];
    expect(shrinkToArea(rings, 100)).toBe(rings);
    expect(shrinkToArea(rings, 150)).toBe(rings);
  });

  it("returns nothing for a target of zero or less", () => {
    expect(shrinkToArea([square(10)], 0)).toEqual([]);
    expect(shrinkToArea([square(10)], -5)).toEqual([]);
  });

  it("drops a part that would vanish rather than overshoot", () => {
    // Shrinking two parts uniformly can remove the small one entirely.
    const rings = [square(4), square(40, 10)];
    const out = shrinkToArea(rings, 900);
    expect(totalArea(out)).toBeLessThanOrEqual(900);
    expect(totalArea(out)).toBeGreaterThan(900 - TOLERANCE_M2);
  });
});

describe("growToArea (PK-75)", () => {
  // An 80 m podium with a 30 × 30 tower at its back corner, as in the podium + tower massing.
  const podium = [square(80)];
  const corner: Vec2[] = [
    [50, 50],
    [80, 50],
    [80, 80],
    [50, 80],
  ];
  const outside = (a: Vec2[][], b: Vec2[][]) => totalArea(subtract(a, b));

  it("grows the floor above inside the plate until just under each target", () => {
    for (const core of [[corner], [square(20, 30)], [L_SHAPE]]) {
      for (const target of [1_500, 3_000, 6_000]) {
        const out = growToArea(core, podium, target);
        const area = totalArea(out);
        expect(area, String(target)).toBeLessThanOrEqual(target);
        expect(area, String(target)).toBeGreaterThan(target - TOLERANCE_M2);
        expect(outside(out, podium)).toBeLessThan(1e-6);
        expect(outside(core, out), "the floor above stands on it").toBeLessThan(1e-6);
      }
    }
  });

  it("keeps the floor above whole when it is already larger than the target", () => {
    const out = growToArea([corner], podium, 500);
    expect(totalArea(out)).toBeCloseTo(900, 6);
    expect(outside([corner], out)).toBeLessThan(1e-6);
  });

  it("returns the plate when it is not larger than the target", () => {
    expect(growToArea([corner], podium, 6_400)).toBe(podium);
  });

  it("only clips the part of the floor above that overhangs the plate", () => {
    const out = growToArea([square(30, 70)], podium, 2_000);
    expect(totalArea(out)).toBeLessThanOrEqual(2_000);
    expect(totalArea(out)).toBeGreaterThan(2_000 - TOLERANCE_M2);
    expect(outside(out, podium)).toBeLessThan(1e-6);
  });

  it("reaches the target across a gap in a plate made of parts (review)", () => {
    // The floor above fills the first part (2,040 m²) long before growth reaches the second, so
    // the area stays flat over a wide range and an unbounded step overshoots far past the target.
    const parts: Vec2[][] = [
      [
        [0, 0],
        [37.06, 0],
        [37.06, 55.06],
        [0, 55.06],
      ],
      [
        [90, 0],
        [112.82, 0],
        [112.82, 15.77],
        [90, 15.77],
      ],
    ];
    const core: Vec2[] = [
      [-24.25, -4.21],
      [11.3, -4.21],
      [11.3, 21.92],
      [-24.25, 21.92],
    ];
    const out = growToArea([core], parts, 2_124.66);
    expect(totalArea(out)).toBeLessThanOrEqual(2_124.66);
    expect(totalArea(out)).toBeGreaterThan(2_124.66 - TOLERANCE_M2);
  });

  it("shrinks the plate inward when there is no floor above", () => {
    const out = growToArea([], podium, 2_000);
    expect(totalArea(out)).toBeGreaterThan(2_000 - TOLERANCE_M2);
    expect(totalArea(out)).toBeLessThanOrEqual(2_000);
  });
});
