// PK-64 (spec 002 §S10 AC2): the OSM "possibly vacant" lots on the map. Shown only once zoomed in
// (they fade in as the zone intro fades out, PK-63), hatched-looking in monsoon ochre (DESIGN §3
// `--settle`: "not settled yet", the tone for unconfirmed data), with the chosen lot outlined.
import type { ExpressionSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { VacantLotCollection } from "../data/schemas.ts";
import { ZONE_INTRO_FULL_ZOOM, ZONE_INTRO_GONE_ZOOM } from "./zoneIntro.ts";

const SOURCE = "vacant-lots";
export const VACANT_FILL_LAYER = "vacant-lots-fill";
export const VACANT_LINE_LAYER = "vacant-lots-line";
export const VACANT_SELECTED_LAYER = "vacant-lots-selected";
/** Below this zoom the lots are not drawn (the zone intro covers the map there). */
export const VACANT_MIN_ZOOM = ZONE_INTRO_FULL_ZOOM;

const SETTLE = "#8a5300"; // --settle
const INK = "#14181b"; // --ink

const EMPTY: VacantLotCollection = { type: "FeatureCollection", features: [] };

/** `full` once the zone intro is gone, fading in from 0 while it fades out. */
const fadeIn = (full: number): ExpressionSpecification => [
  "interpolate",
  ["linear"],
  ["zoom"],
  ZONE_INTRO_FULL_ZOOM,
  0,
  ZONE_INTRO_GONE_ZOOM,
  full,
];

const selectedFilter = (id: number | null): ExpressionSpecification => [
  "==",
  ["get", "id"],
  id ?? -1,
];

/**
 * Draw the lots (or none) and outline `selectedId`. Safe to call after every style load and on
 * every change; `beforeId` keeps them under the zone outline and the plot.
 */
export function syncVacantLots(
  map: MapLibreMap,
  lots: VacantLotCollection | null,
  selectedId: number | null,
  beforeId: string | undefined,
): void {
  const data = lots ?? EMPTY;
  const source = map.getSource<GeoJSONSource>(SOURCE);
  if (source) void source.setData(data);
  else map.addSource(SOURCE, { type: "geojson", data });
  if (!map.getLayer(VACANT_FILL_LAYER)) {
    map.addLayer(
      {
        id: VACANT_FILL_LAYER,
        type: "fill",
        source: SOURCE,
        minzoom: VACANT_MIN_ZOOM,
        paint: { "fill-color": SETTLE, "fill-opacity": fadeIn(0.22) },
      },
      beforeId,
    );
  }
  if (!map.getLayer(VACANT_LINE_LAYER)) {
    map.addLayer(
      {
        id: VACANT_LINE_LAYER,
        type: "line",
        source: SOURCE,
        minzoom: VACANT_MIN_ZOOM,
        layout: { "line-join": "round" },
        paint: {
          "line-color": SETTLE,
          "line-opacity": fadeIn(0.9),
          "line-width": 1.5,
          "line-dasharray": [2, 1.5],
        },
      },
      beforeId,
    );
  }
  if (!map.getLayer(VACANT_SELECTED_LAYER)) {
    map.addLayer(
      {
        id: VACANT_SELECTED_LAYER,
        type: "line",
        source: SOURCE,
        minzoom: VACANT_MIN_ZOOM,
        layout: { "line-join": "round" },
        paint: { "line-color": INK, "line-width": 3 },
      },
      beforeId,
    );
  }
  map.setFilter(VACANT_SELECTED_LAYER, selectedFilter(selectedId));
}
