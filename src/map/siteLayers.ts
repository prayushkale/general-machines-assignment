// The surrounding city (T060, DESIGN §10): neighbour extrusions from the committed snapshot,
// road lines and road-name labels. Buildings standing on the plot are filtered out by id
// (`promoteId`), so the site reads as cleared. Drawn beneath the envelope layer.
import type { FilterSpecification, GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { SiteData } from "../data/loaders.ts";

export interface SiteLayerData {
  data: SiteData;
  hidden: ReadonlySet<number>;
}

const BUILDINGS = "site-buildings";
const ROADS = "site-roads";
const ROAD_NAMES = "site-road-names";
/** DESIGN §3 `--city` (walls). MapLibre's lighting already lifts the roofs toward `--city-top`. */
const CITY = "#D5DAD8";
/** See-through neighbours, so tall buildings in front never hide the envelope (user decision,
 * Story 5 review, 2026-12-06). */
const NEIGHBOUR_OPACITY = 0.5;
const ATTRIBUTION =
  "Buildings © BMA City Planning (สำนักการวางผังและพัฒนาเมือง); © OpenStreetMap contributors";

function hiddenFilter(hidden: ReadonlySet<number>): FilterSpecification {
  return ["!", ["in", ["id"], ["literal", [...hidden]]]];
}

/** The data each map's sources hold now, so new data is pushed with setData (not ignored). */
const drawn = new WeakMap<MapLibreMap, SiteData>();

/**
 * Make the map show `site` (or no city when null). Safe to call again after a style reload:
 * missing sources and layers are re-added. `beforeId` keeps the city under the envelope.
 */
export function syncSiteLayers(
  map: MapLibreMap,
  site: SiteLayerData | null,
  /** `labelBeforeId`: where road names go, when not with the city (default `beforeId`). */
  opts: { beforeId: string | undefined; labelBeforeId?: string | undefined; fadeMs: number },
): void {
  if (!site) {
    for (const id of [ROAD_NAMES, BUILDINGS, ROADS]) if (map.getLayer(id)) map.removeLayer(id);
    for (const id of [BUILDINGS, ROADS]) if (map.getSource(id)) map.removeSource(id);
    drawn.delete(map);
    return;
  }
  if (map.getSource(BUILDINGS)) {
    if (drawn.get(map) !== site.data) {
      void map.getSource<GeoJSONSource>(BUILDINGS)?.setData(site.data.buildings);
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
        id: BUILDINGS,
        type: "fill-extrusion",
        source: BUILDINGS,
        paint: {
          "fill-extrusion-color": CITY,
          "fill-extrusion-height": ["get", "h"],
          "fill-extrusion-base": 0,
          // Fade in when the data arrives (DESIGN §8 Stage Loading: 200 ms, no blocking loader).
          "fill-extrusion-opacity": 0,
          "fill-extrusion-opacity-transition": { duration: opts.fadeMs, delay: 0 },
        },
      },
      opts.beforeId,
    );
    map.setPaintProperty(BUILDINGS, "fill-extrusion-opacity", NEIGHBOUR_OPACITY);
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
  drawn.set(map, site.data);
  map.setFilter(BUILDINGS, hiddenFilter(site.hidden));
}
