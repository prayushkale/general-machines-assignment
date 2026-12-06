// The พ.5 zone the app is built around (PK-61, spec 002 §S7): its outline on the map, and the
// camera limits that keep it on screen. The 7 polygons are copied from the committed
// `public/data/zones-2556.geojson` into `zone-p5.json` (≈ 7 kB gzipped), so the outline and the
// limits are ready with the map, without the 2.9 MB city-wide zone map. `zone.test.ts` fails
// if the two ever drift apart.
import type { ExpressionSpecification, Map as MapLibreMap } from "maplibre-gl";
import zoneP5 from "./zone-p5.json";
import { ZONE_INTRO_FULL_ZOOM, ZONE_INTRO_GONE_ZOOM } from "./zoneIntro.ts";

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

// PK-63 (spec 002 §S9): the zone intro. Zoomed out, the zone is tinted and the rest of the city
// dimmed (the label is `ui/ZoneIntro.tsx`); both fade out with the zoom (`zoneIntro.ts`),
// leaving the outline.

/**
 * Everything but the zone: a world-sized ring with the พ.5 polygons cut out as holes. MapLibre
 * tells holes from outer rings by winding, so the outer ring runs counter-clockwise and each hole
 * clockwise (RFC 7946); the zone's rings are counter-clockwise, so they are reversed.
 */
export const ZONE_DIM_MASK: {
  type: "FeatureCollection";
  features: { type: "Feature"; properties: object; geometry: ZoneFeature["geometry"] }[];
} = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: {},
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-180, -85],
            [180, -85],
            [180, 85],
            [-180, 85],
            [-180, -85],
          ],
          ...ZONE_OUTLINE.features.map((f) => clockwise(f.geometry.coordinates[0] ?? [])),
        ],
      },
    },
  ],
};

function clockwise(ring: [number, number][]): [number, number][] {
  let twiceArea = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0 = 0, y0 = 0] = ring[i] ?? [];
    const [x1 = 0, y1 = 0] = ring[i + 1] ?? [];
    twiceArea += x0 * y1 - x1 * y0;
  }
  return twiceArea > 0 ? [...ring].reverse() : ring;
}

const DIM_SOURCE = "zone-p5-dim";
export const ZONE_DIM_LAYER = "zone-p5-dim";
export const ZONE_TINT_LAYER = "zone-p5-tint";

/** A fill opacity of `full` at zoom ≤ 14, fading linearly to 0 at zoom 15. */
const fading = (full: number): ExpressionSpecification => [
  "interpolate",
  ["linear"],
  ["zoom"],
  ZONE_INTRO_FULL_ZOOM,
  full,
  ZONE_INTRO_GONE_ZOOM,
  0,
];

/** Insert anything the intro must cover (the city) before this layer: the lower of its two fills. */
export const ZONE_INTRO_BOTTOM_LAYER = ZONE_DIM_LAYER;

/**
 * Where the intro sits in the map's layer stack (`layerIds`, bottom first), for the E2E tests:
 * "over-city" when its fills lie above every `cityIds` layer on the map and under the outline,
 * "under-city" otherwise, and "none" before the fills exist.
 */
export function zoneIntroPlacement(
  layerIds: readonly string[],
  cityIds: readonly string[],
): "over-city" | "under-city" | "none" {
  const dim = layerIds.indexOf(ZONE_DIM_LAYER);
  const tint = layerIds.indexOf(ZONE_TINT_LAYER);
  if (dim < 0 || tint < 0) return "none";
  const outline = layerIds.indexOf(ZONE_OUTLINE_LAYER);
  const city = Math.max(-1, ...cityIds.map((id) => layerIds.indexOf(id)));
  const bottom = Math.min(dim, tint);
  const top = Math.max(dim, tint);
  return city < bottom && (outline < 0 || top < outline) ? "over-city" : "under-city";
}

/**
 * Draw the zone intro fills: the city outside dimmed with soot (`--ink`) and the zone washed in
 * zoning red (`--limit`, the colour the Bangkok plan gives commercial land, DESIGN §3 note 2).
 * Safe to call after every style load; `beforeId` keeps both under the zone outline.
 */
export function syncZoneIntro(map: MapLibreMap, beforeId: string | undefined): void {
  // Shared with the outline; added here too so the intro does not depend on call order.
  if (!map.getSource(SOURCE)) map.addSource(SOURCE, { type: "geojson", data: ZONE_OUTLINE });
  if (!map.getSource(DIM_SOURCE)) {
    map.addSource(DIM_SOURCE, { type: "geojson", data: ZONE_DIM_MASK });
  }
  if (!map.getLayer(ZONE_DIM_LAYER)) {
    map.addLayer(
      {
        id: ZONE_DIM_LAYER,
        type: "fill",
        source: DIM_SOURCE,
        paint: { "fill-color": "#14181B", "fill-opacity": fading(0.32) },
      },
      beforeId,
    );
  }
  if (!map.getLayer(ZONE_TINT_LAYER)) {
    map.addLayer(
      {
        id: ZONE_TINT_LAYER,
        type: "fill",
        source: SOURCE,
        paint: { "fill-color": "#C0182A", "fill-opacity": fading(0.1) },
      },
      beforeId,
    );
  }
}
