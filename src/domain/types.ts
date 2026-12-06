// Shared primitive types of the domain core (data-model.md). Units: metres, m², degrees.

/** Local plane point in metres: x east, y north, about the plot centroid. */
export type Vec2 = readonly [x: number, y: number];

/** WGS84 longitude, latitude in degrees. */
export type LngLat = readonly [lng: number, lat: number];

export interface RaiNganWah {
  rai: number;
  ngan: number;
  wah: number;
}
