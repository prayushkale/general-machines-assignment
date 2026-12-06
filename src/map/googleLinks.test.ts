// PK-65 AC2: "Open in Google Maps ↗" and "Street View ↗" link-outs (Google Maps URLs, no key).
// Street View stands on the road in front of the plot and looks at it.
import { describe, expect, it } from "vitest";
import { toLocal, type LngLat, type Vec2 } from "../domain/index.ts";
import { googleMapsUrl, streetViewSpot, streetViewUrl } from "./googleLinks.ts";

const ORIGIN: LngLat = [100.5408, 13.7453];
// A 20 m square, counter-clockwise, in metres east / north of ORIGIN's corner.
const SQUARE: Vec2[] = [
  [0, 0],
  [20, 0],
  [20, 20],
  [0, 20],
];

describe("googleMapsUrl", () => {
  it("opens Google's satellite map at the plot, close in", () => {
    expect(googleMapsUrl([100.5408123456, 13.7453987654])).toBe(
      "https://www.google.com/maps/@?api=1&map_action=map&center=13.745399,100.540812&zoom=19&basemap=satellite",
    );
  });
});

describe("streetViewUrl", () => {
  it("opens a Street View panorama at the viewpoint, facing the heading", () => {
    expect(streetViewUrl({ viewpoint: [100.54, 13.745], heading: 270 })).toBe(
      "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=13.745000,100.540000&heading=270&pitch=0&fov=90",
    );
  });
});

describe("streetViewSpot", () => {
  it("stands in the middle of the road in front of the frontage edge and looks into the plot", () => {
    // Edge 0 runs west → east along y = 0, so the road is to the south and the plot to the north.
    const spot = streetViewSpot(ORIGIN, SQUARE, 0, 10);
    expect(spot.heading).toBe(0);
    // The viewpoint is 10 m east (edge midpoint) and 5 m south (half the road) of the origin.
    const back = toLocal([ORIGIN, spot.viewpoint]).local;
    const dx = (back[1]?.[0] ?? 0) - (back[0]?.[0] ?? 0);
    const dy = (back[1]?.[1] ?? 0) - (back[0]?.[1] ?? 0);
    expect(dx).toBeCloseTo(10, 1);
    expect(dy).toBeCloseTo(-5, 1);
  });

  it("faces west when the road runs along the east side", () => {
    // Edge 1 runs south → north along x = 20: the road is east of the plot.
    const spot = streetViewSpot(ORIGIN, SQUARE, 1, 8);
    expect(spot.heading).toBe(270);
    const back = toLocal([ORIGIN, spot.viewpoint]).local;
    expect((back[1]?.[0] ?? 0) - (back[0]?.[0] ?? 0)).toBeCloseTo(24, 1);
    expect((back[1]?.[1] ?? 0) - (back[0]?.[1] ?? 0)).toBeCloseTo(10, 1);
  });

  it("gives a heading in [0, 360) for a slanted frontage", () => {
    // Edge from (0,0) to (10,-10): the plot lies to its north-east, so the camera looks NE (45°).
    const spot = streetViewSpot(
      ORIGIN,
      [
        [0, 0],
        [10, -10],
        [20, 0],
        [10, 10],
      ],
      0,
      6,
    );
    expect(spot.heading).toBe(45);
  });

  it("falls back to the plot's centre on an unknown edge", () => {
    const spot = streetViewSpot(ORIGIN, SQUARE, 9, 10);
    expect(spot.heading).toBe(0);
    const back = toLocal([ORIGIN, spot.viewpoint]).local;
    expect((back[1]?.[0] ?? 0) - (back[0]?.[0] ?? 0)).toBeCloseTo(10, 1);
    expect((back[1]?.[1] ?? 0) - (back[0]?.[1] ?? 0)).toBeCloseTo(10, 1);
  });
});
