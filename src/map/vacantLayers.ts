// PK-64 (spec 002 §S10 AC2): the OSM "possibly vacant" lots on the map. Shown only once zoomed in
// (they fade in as the zone intro fades out, PK-63), hatched-looking in monsoon ochre (DESIGN §3
// `--settle`: "not settled yet", the tone for unconfirmed data), with the chosen lot outlined.
// PK-102 (spec 004 §S3): bright amber over satellite imagery, and hidden while a plot is drawn.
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
/** Over satellite imagery the ochre disappears into the photo: a bright amber stands out. */
const AMBER = "#f59e0b";

/** What decides how the lots are drawn: imagery under them, and whether a plot is being drawn. */
export interface VacantLotsLook {
  imagery: boolean;
  drawing: boolean;
}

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
  look: VacantLotsLook,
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
  setVacantLotsLook(map, look);
}

const LOT_LAYERS = [VACANT_FILL_LAYER, VACANT_LINE_LAYER, VACANT_SELECTED_LAYER] as const;

/**
 * Hide the lots while drawing (they would compete with the corners being placed), else style
 * them for the base layer: bright amber with a solid border over imagery, dashed ochre on the
 * map. No lots on the map yet: nothing to do.
 */
export function setVacantLotsLook(map: MapLibreMap, look: VacantLotsLook): void {
  if (!map.getLayer(VACANT_FILL_LAYER)) return;
  for (const id of LOT_LAYERS) {
    map.setLayoutProperty(id, "visibility", look.drawing ? "none" : "visible");
  }
  const color = look.imagery ? AMBER : SETTLE;
  map.setPaintProperty(VACANT_FILL_LAYER, "fill-color", color);
  map.setPaintProperty(VACANT_FILL_LAYER, "fill-opacity", fadeIn(look.imagery ? 0.55 : 0.22));
  map.setPaintProperty(VACANT_LINE_LAYER, "line-color", color);
  map.setPaintProperty(VACANT_LINE_LAYER, "line-opacity", fadeIn(look.imagery ? 1 : 0.9));
  map.setPaintProperty(VACANT_LINE_LAYER, "line-width", look.imagery ? 2.5 : 1.5);
  // undefined unsets the dashes: a solid line (MapLibre's default).
  map.setPaintProperty(VACANT_LINE_LAYER, "line-dasharray", look.imagery ? undefined : [2, 1.5]);
}

/** How the lots are drawn now, read back from the layers (for tests and devtools): "none"
 * before they are added, "mixed" when a layer is missing or the layers match no look (the
 * fill and the outline are both checked, so a rejected border style does not pass as done). */
export function readVacantLotsLook(
  map: MapLibreMap,
): "hidden" | "imagery" | "map" | "none" | "mixed" {
  if (!map.getLayer(VACANT_FILL_LAYER)) return "none";
  if (!LOT_LAYERS.every((id) => map.getLayer(id))) return "mixed";
  const on = LOT_LAYERS.map((id) => map.getLayoutProperty(id, "visibility") !== "none");
  if (on.every((v) => !v)) return "hidden";
  if (!on.every(Boolean)) return "mixed";
  const fill: unknown = map.getPaintProperty(VACANT_FILL_LAYER, "fill-color");
  const line: unknown = map.getPaintProperty(VACANT_LINE_LAYER, "line-color");
  const width: unknown = map.getPaintProperty(VACANT_LINE_LAYER, "line-width");
  if (fill === AMBER && line === AMBER && width === 2.5) return "imagery";
  if (fill === SETTLE && line === SETTLE && width === 1.5) return "map";
  return "mixed";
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
