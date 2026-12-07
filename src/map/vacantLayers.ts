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

type Pos = readonly [number, number];

function inRing(p: Pos, ring: readonly Pos[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] ?? [0, 0];
    const [xj, yj] = ring[j] ?? [0, 0];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Whether a click on a lot should open it. Not while drawing (the click places a corner), not on
 * a corner peg or a plot edge (they drag or pick the road edge), and not inside the plot being
 * edited (the user is working on their plot, not looking for another), and not at street level.
 */
export function lotClickOpens(click: {
  drawMode: "idle" | "drawing" | "editing";
  onPeg: boolean;
  onEdge: boolean;
  /** At street level a press on the map looks around (PK-103): it never opens a lot. */
  walking: boolean;
  at: Pos;
  plot: readonly Pos[];
}): boolean {
  if (click.walking || click.drawMode === "drawing" || click.onPeg || click.onEdge) return false;
  return !(click.drawMode === "editing" && click.plot.length >= 3 && inRing(click.at, click.plot));
}
