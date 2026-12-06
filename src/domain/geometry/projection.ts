// Equirectangular projection about the plot's corner centroid (research R11).
// Distortion at plot scale is well under 0.1 %, and every law distance is in metres.
import type { LngLat, Vec2 } from "../types.ts";

/** Mean Earth radius (IUGG), metres. */
const EARTH_RADIUS_M = 6_371_008.8;
const RAD = Math.PI / 180;

export function toLocal(plot: readonly LngLat[]): { origin: LngLat; local: Vec2[] } {
  const n = plot.length || 1;
  const origin: LngLat = [
    plot.reduce((s, p) => s + p[0], 0) / n,
    plot.reduce((s, p) => s + p[1], 0) / n,
  ];
  const kx = EARTH_RADIUS_M * RAD * Math.cos(origin[1] * RAD);
  const ky = EARTH_RADIUS_M * RAD;
  return {
    origin,
    local: plot.map(([lng, lat]): Vec2 => [(lng - origin[0]) * kx, (lat - origin[1]) * ky]),
  };
}

export function toLngLat(origin: LngLat, p: Vec2): LngLat {
  const kx = EARTH_RADIUS_M * RAD * Math.cos(origin[1] * RAD);
  const ky = EARTH_RADIUS_M * RAD;
  return [origin[0] + p[0] / kx, origin[1] + p[1] / ky];
}
