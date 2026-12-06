// Polygon basics: signed area, CCW normalisation, simplicity, rai-ngan-wah (FR-004).
import { describe, expect, it } from "vitest";
import { ensureCcw, isSimple, plotArea, signedArea, toRaiNganWah } from "./polygon.ts";
import { toLngLat } from "./projection.ts";
import type { LngLat, Vec2 } from "../types.ts";

const SQUARE_CCW: Vec2[] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
];

describe("signedArea", () => {
  it("is positive for counter-clockwise corners and negative for clockwise", () => {
    expect(signedArea(SQUARE_CCW)).toBe(100);
    expect(signedArea([...SQUARE_CCW].reverse())).toBe(-100);
  });

  it("handles a concave L-shape", () => {
    const l: Vec2[] = [
      [0, 0],
      [20, 0],
      [20, 10],
      [10, 10],
      [10, 20],
      [0, 20],
    ];
    expect(signedArea(l)).toBe(300);
  });
});

describe("ensureCcw", () => {
  it("leaves CCW input unchanged and reverses CW input", () => {
    expect(ensureCcw(SQUARE_CCW)).toEqual({ points: SQUARE_CCW, reversed: false });
    const cw = [...SQUARE_CCW].reverse();
    const out = ensureCcw(cw);
    expect(out.reversed).toBe(true);
    expect(signedArea(out.points)).toBe(100);
  });
});

describe("isSimple", () => {
  it("accepts a square and an L-shape", () => {
    expect(isSimple(SQUARE_CCW)).toBe(true);
    expect(
      isSimple([
        [0, 0],
        [20, 0],
        [20, 10],
        [10, 10],
        [10, 20],
        [0, 20],
      ]),
    ).toBe(true);
  });

  it("rejects a bow-tie whose edges cross", () => {
    expect(
      isSimple([
        [0, 0],
        [10, 10],
        [10, 0],
        [0, 10],
      ]),
    ).toBe(false);
  });

  it("rejects repeated corners (zero-length edges)", () => {
    expect(
      isSimple([
        [0, 0],
        [10, 0],
        [10, 0],
        [0, 10],
      ]),
    ).toBe(false);
  });
});

describe("toRaiNganWah (1 rai = 1,600 m², 1 ngan = 400 m², 1 wah = 4 m²)", () => {
  it("converts 6,400 m² to 4 rai 0 ngan 0 wah", () => {
    expect(toRaiNganWah(6_400)).toEqual({ rai: 4, ngan: 0, wah: 0 });
  });

  it("converts 2,004 m² to 1 rai 1 ngan 1 wah", () => {
    expect(toRaiNganWah(2_004)).toEqual({ rai: 1, ngan: 1, wah: 1 });
  });

  it("rounds to the nearest square wah, so 6,399.6 m² still reads 4-0-0", () => {
    expect(toRaiNganWah(6_399.6)).toEqual({ rai: 4, ngan: 0, wah: 0 });
  });

  it("carries a rounded-up wah into the rai", () => {
    // 399.9 wah rounds to 400 wah = 1 rai exactly.
    expect(toRaiNganWah(1_599.6)).toEqual({ rai: 1, ngan: 0, wah: 0 });
  });
});

describe("plotArea", () => {
  it("measures an 80 m square given in longitude and latitude as 6,400 m²", () => {
    const origin: LngLat = [100.541, 13.7445];
    const plot = (
      [
        [-40, -40],
        [40, -40],
        [40, 40],
        [-40, 40],
      ] as Vec2[]
    ).map((p) => toLngLat(origin, p));
    const a = plotArea(plot);
    expect(a.m2).toBeCloseTo(6_400, 3);
    expect([a.rai, a.ngan, a.wah]).toEqual([4, 0, 0]);
  });
});

describe("toRaiNganWah (1 rai = 1,600 m², 1 ngan = 400 m², 1 wah = 4 m², whole wah)", () => {
  it.each([
    [1598, { rai: 1, ngan: 0, wah: 0 }],
    [1601.9, { rai: 1, ngan: 0, wah: 0 }],
    [399.9, { rai: 0, ngan: 1, wah: 0 }],
    [2, { rai: 0, ngan: 0, wah: 1 }],
    [0, { rai: 0, ngan: 0, wah: 0 }],
  ])("%d m² → %o", (m2, expected) => {
    expect(toRaiNganWah(m2)).toEqual(expected);
  });
});
