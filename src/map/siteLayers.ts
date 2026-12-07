// The surrounding city (T060, DESIGN §10): neighbour extrusions from the committed snapshot,
// road lines and road-name labels. Buildings standing on the plot are filtered out by id
// (`promoteId`), so the site reads as cleared. Drawn beneath the envelope layer.
// PK-62: neighbours have a look: flat footprints in Plan, and Solid / Ghost / Off in 3D.
import type { FilterSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { SiteData } from "../data/loaders.ts";

export interface SiteLayerData {
  data: SiteData;
  hidden: ReadonlySet<number>;
}

const BUILDINGS = "site-buildings";
/** Flat footprints on the ground (Plan) and their outlines (Ghost), from the same source. */
const FOOTPRINTS = "site-footprints";
const OUTLINES = "site-outlines";
const ROADS = "site-roads";
const ROAD_NAMES = "site-road-names";
/** The city's layers on and above the ground, without the road names (those stay readable on
 * top). The zone intro's dim and tint must cover them (PK-63). */
export const SITE_CITY_LAYERS: readonly string[] = [ROADS, FOOTPRINTS, OUTLINES, BUILDINGS];
/** DESIGN §3 `--city` (footprints and walls) and `--city-top` (extruded roofs, T093). */
const CITY = "#D5DAD8";
const CITY_TOP = "#ECEFED";
/** DESIGN §3 / §10 `--bg-stage`: monsoon haze fading distant neighbours into the horizon. */
const BG_STAGE = "#E6EAE8";
/** Solid: completely opaque neighbours (PK-102, spec 004 §S3 AC3). */
const NEIGHBOUR_OPACITY = 1;
/** Ghost: see-through at 50 % (what Solid used to be), with its footprint outlined so the
 * street pattern still reads and tall buildings in front never hide the envelope. */
const GHOST_OPACITY = 0.5;
/** Footprint outline (Ghost): DESIGN §3 `--line-strong`-like grey, thin. */
const OUTLINE = "#9AA3A0";

/** Over satellite imagery (PK-65): the flat footprints and road lines become a light veil, so
 * the photo shows through; road names and the 3D neighbours are unchanged. */
const FOOTPRINT_OVER_IMAGERY = 0.2;
const ROADS_OVER_IMAGERY = 0.4;

export function setCityOverImagery(map: MapLibreMap, imagery: boolean): void {
  if (map.getLayer(FOOTPRINTS)) {
    map.setPaintProperty(FOOTPRINTS, "fill-opacity", imagery ? FOOTPRINT_OVER_IMAGERY : 1);
  }
  if (map.getLayer(ROADS)) {
    map.setPaintProperty(ROADS, "line-opacity", imagery ? ROADS_OVER_IMAGERY : 1);
  }
}

/** The Neighbours setting in 3D (PK-62; saved with the session). */
export type NeighboursMode = "solid" | "ghost" | "off";
/** How neighbours are drawn now: Plan is always flat footprints (no extrusions). */
export type NeighboursLook = NeighboursMode | "flat";

export function neighboursLook(view: "plan" | "3d", mode: NeighboursMode): NeighboursLook {
  return view === "plan" ? "flat" : mode;
}

/** What the map shows now, read back from its layers (for tests and devtools): "none" without
 * a city, "mixed" when the layers match no look (a failed switch). */
export function readNeighboursLook(map: MapLibreMap): NeighboursLook | "none" | "mixed" {
  if (!map.getLayer(BUILDINGS)) return "none";
  const on = (id: string) => map.getLayoutProperty(id, "visibility") !== "none";
  const key = [on(BUILDINGS), on(FOOTPRINTS), on(OUTLINES)].join();
  const opacity: unknown = map.getPaintProperty(BUILDINGS, "fill-extrusion-opacity");
  if (key === "false,true,false") return "flat";
  if (key === "false,false,false") return "off";
  if (key === "true,false,false" && opacity === NEIGHBOUR_OPACITY) return "solid";
  if (key === "true,false,true" && opacity === GHOST_OPACITY) return "ghost";
  return "mixed";
}

/** Shows the layers `look` needs and hides the rest. No city on the map: nothing to do. */
export function setNeighboursLook(map: MapLibreMap, look: NeighboursLook): void {
  if (!map.getLayer(BUILDINGS)) return;
  const show = (id: string, on: boolean) => {
    map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  };
  const extruded = look === "solid" || look === "ghost";
  show(BUILDINGS, extruded);
  show(FOOTPRINTS, look === "flat");
  show(OUTLINES, look === "ghost");
  if (extruded) {
    map.setPaintProperty(
      BUILDINGS,
      "fill-extrusion-opacity",
      look === "ghost" ? GHOST_OPACITY : NEIGHBOUR_OPACITY,
    );
  }
}
const ATTRIBUTION =
  "Buildings © BMA City Planning (สำนักการวางผังและพัฒนาเมือง); © OpenStreetMap contributors";

function hiddenFilter(hidden: ReadonlySet<number>): FilterSpecification {
  return ["!", ["in", ["id"], ["literal", [...hidden]]]];
}

/** The GeoJSON objects each map's sources hold now, so only a changed source gets setData. */
const drawn = new WeakMap<
  MapLibreMap,
  { buildings: SiteData["buildings"]; roads: SiteData["roads"] }
>();

/**
 * Make the map show `site` (or no city when null). Safe to call again after a style reload:
 * missing sources and layers are re-added. `beforeId` keeps the city under the envelope.
 */
export function syncSiteLayers(
  map: MapLibreMap,
  site: SiteLayerData | null,
  /** `labelBeforeId`: where road names go, when not with the city (default `beforeId`). */
  opts: {
    beforeId: string | undefined;
    labelBeforeId?: string | undefined;
    fadeMs: number;
    look: NeighboursLook;
  },
): void {
  if (!site) {
    for (const id of [ROAD_NAMES, BUILDINGS, OUTLINES, FOOTPRINTS, ROADS]) {
      if (map.getLayer(id)) map.removeLayer(id);
    }
    for (const id of [BUILDINGS, ROADS]) if (map.getSource(id)) map.removeSource(id);
    drawn.delete(map);
    return;
  }
  if (map.getSource(BUILDINGS)) {
    const prev = drawn.get(map);
    if (prev?.buildings !== site.data.buildings) {
      void map.getSource<GeoJSONSource>(BUILDINGS)?.setData(site.data.buildings);
    }
    if (prev?.roads !== site.data.roads) {
      void map.getSource<GeoJSONSource>(ROADS)?.setData(site.data.roads);
    }
  } else {
    map.addSource(BUILDINGS, {
      type: "geojson",
      data: site.data.buildings,
      promoteId: "id",
      attribution: ATTRIBUTION,
    });
    map.addSource(ROADS, { type: "geojson", data: site.data.roads });
    map.addLayer(
      {
        id: ROADS,
        type: "line",
        source: ROADS,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#ffffff",
          "line-width": ["interpolate", ["linear"], ["zoom"], 14, 1, 18, 8],
        },
      },
      opts.beforeId,
    );
    map.addLayer(
      {
        id: FOOTPRINTS,
        type: "fill",
        source: BUILDINGS,
        layout: { visibility: "none" },
        paint: { "fill-color": CITY, "fill-outline-color": OUTLINE },
      },
      opts.beforeId,
    );
    map.addLayer(
      {
        id: OUTLINES,
        type: "line",
        source: BUILDINGS,
        layout: { visibility: "none" },
        paint: { "line-color": OUTLINE, "line-width": 1, "line-opacity": 0.8 },
      },
      opts.beforeId,
    );
    map.addLayer(
      {
        id: BUILDINGS,
        type: "fill-extrusion",
        source: BUILDINGS,
        paint: {
          "fill-extrusion-color": CITY_TOP,
          "fill-extrusion-vertical-gradient": true,
          "fill-extrusion-height": ["get", "h"],
          "fill-extrusion-base": 0,
          // Fade in when the data arrives (DESIGN §8 Stage Loading: 200 ms, no blocking loader).
          "fill-extrusion-opacity": 0,
          "fill-extrusion-opacity-transition": { duration: opts.fadeMs, delay: 0 },
        },
      },
      opts.beforeId,
    );
    // T093 (DESIGN §10): monsoon haze fading distant neighbours into `--bg-stage` and subtle
    // directional light so vertical walls drop from `--city-top` toward `--city`.
    if (typeof map.setSky === "function") {
      map.setSky({
        "sky-color": BG_STAGE,
        "horizon-color": BG_STAGE,
        "fog-color": BG_STAGE,
        "fog-ground-blend": 0.45,
        "horizon-fog-blend": 0.85,
        "sky-horizon-blend": 0.5,
      });
    }
    if (typeof map.setLight === "function") {
      map.setLight({
        anchor: "viewport",
        color: "#ffffff",
        intensity: 0.25,
        position: [1.15, 210, 30],
      });
    }
    // Labels need the basemap's glyphs; on the plain-haze fallback there are none. English name
    // first, else the Thai one (the basemap font has Thai glyphs). Under the envelope too, so a
    // label never covers the allowed space.
    if (map.getStyle().glyphs) {
      map.addLayer(
        {
          id: ROAD_NAMES,
          type: "symbol",
          source: ROADS,
          minzoom: 15,
          filter: ["any", ["has", "name"], ["has", "nameTh"]],
          layout: {
            "symbol-placement": "line",
            "text-field": ["coalesce", ["get", "name"], ["get", "nameTh"]],
            "text-font": ["Noto Sans Regular"],
            "text-size": 12,
          },
          paint: { "text-color": "#1f2a2e", "text-halo-color": "#ffffff", "text-halo-width": 1.5 },
        },
        opts.labelBeforeId ?? opts.beforeId,
      );
    }
  }
  drawn.set(map, { buildings: site.data.buildings, roads: site.data.roads });
  const filter = hiddenFilter(site.hidden);
  for (const id of [BUILDINGS, FOOTPRINTS, OUTLINES]) map.setFilter(id, filter);
  // After the layers exist; the extrusion's opacity change fades it in from 0 on first load.
  setNeighboursLook(map, opts.look);
}
