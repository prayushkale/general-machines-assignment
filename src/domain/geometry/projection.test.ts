// Local equirectangular projection about the plot centroid (research R11).
import { describe, expect, it } from "vitest";
import { toLngLat, toLocal } from "./projection.ts";
import type { LngLat } from "../types.ts";

const GAYSORN: LngLat = [100.541, 13.7445];

describe("toLocal", () => {
  it("puts the origin at the corner centroid, so local corners average to zero", () => {
    const plot: LngLat[] = [
      [100.54, 13.744],
      [100.542, 13.744],
      [100.542, 13.745],
      [100.54, 13.745],
    ];
    const { origin, local } = toLocal(plot);
    expect(origin[0]).toBeCloseTo(100.541, 9);
    expect(origin[1]).toBeCloseTo(13.7445, 9);
    const sx = local.reduce((s, p) => s + p[0], 0);
    const sy = local.reduce((s, p) => s + p[1], 0);
    expect(sx).toBeCloseTo(0, 6);
    expect(sy).toBeCloseTo(0, 6);
  });

  it("maps 0.001° of latitude to about 111.2 m north", () => {
    const { local } = toLocal([GAYSORN, [GAYSORN[0], GAYSORN[1] + 0.001]]);
    const [a, b] = local as [readonly [number, number], readonly [number, number]];
    expect(b[1] - a[1]).toBeCloseTo(111.195, 2);
    expect(b[0] - a[0]).toBeCloseTo(0, 9);
  });

  it("shrinks longitude by cos(latitude): 0.001° east ≈ 108.0 m at 13.74° N", () => {
    const { local } = toLocal([GAYSORN, [GAYSORN[0] + 0.001, GAYSORN[1]]]);
    const [a, b] = local as [readonly [number, number], readonly [number, number]];
    expect(b[0] - a[0]).toBeCloseTo(108.01, 1);
  });
});

describe("toLngLat", () => {
  it("round-trips local metres back to the same longitude and latitude", () => {
    const plot: LngLat[] = [
      [100.5405123, 13.7448021],
      [100.5412, 13.7448],
      [100.5411, 13.7441],
    ];
    const { origin, local } = toLocal(plot);
    local.forEach((p, i) => {
      const back = toLngLat(origin, p);
      expect(back[0]).toBeCloseTo((plot[i] as LngLat)[0], 10);
      expect(back[1]).toBeCloseTo((plot[i] as LngLat)[1], 10);
    });
  });
});
