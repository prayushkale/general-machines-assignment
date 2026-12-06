// The พ.5 zone the app is built around (PK-61, spec 002 §S7): its outline on the map, and the
// camera limits that keep it on screen. The 7 polygons are copied from the committed
// `public/data/zones-2556.geojson` into `zone-p5.json` (≈ 7 kB gzipped), so the outline and the
// limits are ready with the map, without the 2.9 MB city-wide zone map. `zone.test.ts` fails
// if the two ever drift apart.
import type { Map as MapLibreMap } from "maplibre-gl";
import zoneP5 from "./zone-p5.json";

interface ZoneFeature {
  type: "Feature";
  properties: { code: string; subZone: string; far: number; osr: number };
  geometry: { type: "Polygon"; coordinates: [number, number][][] };
}

export const ZONE_OUTLINE = zoneP5 as { type: "FeatureCollection"; features: ZoneFeature[] };

/** [west, south, east, north] of the พ.5 polygons. */
export const ZONE_BBOX: readonly [number, number, number, number] = (() => {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of ZONE_OUTLINE.features) {
    for (const ring of f.geometry.coordinates) {
      for (const [lng = NaN, lat = NaN] of ring) {
        w = Math.min(w, lng);
        e = Math.max(e, lng);
        s = Math.min(s, lat);
        n = Math.max(n, lat);
      }
    }
  }
  return [w, s, e, n];
})();

/** Room around the zone, as a share of its size on each side (spec: "+ ~20 % margin"). */
const MARGIN = 0.2;
/** MapLibre's world is 512 px wide at zoom 0. */
const WORLD_PX = 512;

const mercX = (lng: number) => (lng + 180) / 360;
const mercY = (lat: number) =>
  (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
const lngOf = (x: number) => x * 360 - 180;
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

export interface ZoneLimits {
  /** [[west, south], [east, north]] */
  maxBounds: [[number, number], [number, number]];
  minZoom: number;
}

/**
 * The pan box and the zoom-out limit for a `width` × `height` px map. MapLibre keeps the whole
 * viewport inside `maxBounds`, so a box with the zone's own shape would hide part of the zone on
 * a screen of another shape (a phone held upright). The zone plus its margin is therefore
 * widened, about its centre, to the viewport's shape; at `minZoom` that box exactly fills the
 * screen. Null while the container has no size.
 */
export function zoneLimits(width: number, height: number): ZoneLimits | null {
  if (!(width > 0 && height > 0)) return null;
  const [w, s, e, n] = ZONE_BBOX;
  const cx = (mercX(w) + mercX(e)) / 2;
  const cy = (mercY(n) + mercY(s)) / 2;
  let halfW = ((mercX(e) - mercX(w)) / 2) * (1 + 2 * MARGIN);
  let halfH = ((mercY(s) - mercY(n)) / 2) * (1 + 2 * MARGIN);
  if (halfW / halfH < width / height) halfW = (halfH * width) / height;
  else halfH = (halfW * height) / width;
  return {
    maxBounds: [
      [lngOf(cx - halfW), latOf(cy + halfH)],
      [lngOf(cx + halfW), latOf(cy - halfH)],
    ],
    minZoom: Math.log2(width / (2 * halfW * WORLD_PX)),
  };
}

/**
 * The camera centre, kept inside the zone's box. `maxBounds` alone lets a zoomed-in view slide
 * wholly into the margin; with its centre in the box, at least a quarter of the screen is zone.
 */
export function clampToZone([lng, lat]: readonly [number, number]): [number, number] {
  const [w, s, e, n] = ZONE_BBOX;
  return [Math.min(e, Math.max(w, lng)), Math.min(n, Math.max(s, lat))];
}

const SOURCE = "zone-p5";
export const ZONE_OUTLINE_LAYER = "zone-p5-outline";

/**
 * Draw the zone outline: a thin dashed line in zoning red (DESIGN §3 `--limit`, "the law's
 * line"), quieter than the plot's 2 px solid outline. Safe to call after every style load;
 * `beforeId` keeps it under the envelope.
 */
export function syncZoneOutline(map: MapLibreMap, beforeId: string | undefined): void {
  if (!map.getSource(SOURCE)) map.addSource(SOURCE, { type: "geojson", data: ZONE_OUTLINE });
  if (map.getLayer(ZONE_OUTLINE_LAYER)) return;
  map.addLayer(
    {
      id: ZONE_OUTLINE_LAYER,
      type: "line",
      source: SOURCE,
      layout: { "line-join": "round" },
      paint: {
        "line-color": "#C0182A",
        "line-opacity": 0.7,
        "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.5, 17, 2.5],
        "line-dasharray": [3, 2],
      },
    },
    beforeId,
  );
}
