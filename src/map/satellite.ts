// Map / Satellite (PK-65 AC1, ADR-007): Esri World Imagery (0.5 m over Bangkok, March 2026,
// MAP_VIEWS_RESEARCH §1) as a raster layer under the city, behind one public key that Esri locks
// to our sites' addresses. No key: no layer and no toggle; the app is unchanged.
import type { Map as MapLibreMap } from "maplibre-gl";

export type BaseLayer = "map" | "satellite";

/** ArcGIS Location Platform's imagery host; also in the CSP (public/_headers). */
export const ESRI_TILE_HOST = "https://ibasemaps-api.arcgis.com";
/** Esri's required "Powered by Esri" plus the service's copyright text (MAP_VIEWS_RESEARCH §1). */
export const ESRI_ATTRIBUTION =
  "Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community";

export const SATELLITE_SOURCE = "satellite";
export const SATELLITE_LAYER = "satellite";

/** The key from the build (`VITE_ESRI_KEY`), or null when there is none. */
export function esriKey(env: Record<string, unknown> = import.meta.env): string | null {
  const key = env["VITE_ESRI_KEY"];
  return typeof key === "string" && key.trim() !== "" ? key.trim() : null;
}

export function satelliteTileUrl(key: string): string {
  return `${ESRI_TILE_HOST}/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${encodeURIComponent(key)}`;
}

/**
 * Adds the imagery (once per style) under `beforeId` and shows it for "satellite". MapLibre loads
 * no tiles and shows no attribution for a hidden layer, so "map" costs nothing.
 */
export function syncSatellite(
  map: MapLibreMap,
  key: string | null,
  layer: BaseLayer,
  beforeId: string,
): void {
  if (key === null) return;
  if (!map.getSource(SATELLITE_SOURCE)) {
    map.addSource(SATELLITE_SOURCE, {
      type: "raster",
      tiles: [satelliteTileUrl(key)],
      tileSize: 256,
      // Esri's imagery stops at 19 over Bangkok; closer in, MapLibre enlarges zoom-19 tiles.
      maxzoom: 19,
      attribution: ESRI_ATTRIBUTION,
    });
  }
  const visibility = layer === "satellite" ? "visible" : "none";
  if (!map.getLayer(SATELLITE_LAYER)) {
    map.addLayer(
      { id: SATELLITE_LAYER, type: "raster", source: SATELLITE_SOURCE, layout: { visibility } },
      beforeId,
    );
  } else {
    map.setLayoutProperty(SATELLITE_LAYER, "visibility", visibility);
  }
}

/** The base layer on screen, read back from the map (for the E2E tests). */
export function readBaseLayer(map: MapLibreMap): BaseLayer {
  return map.getLayer(SATELLITE_LAYER) &&
    map.getLayoutProperty(SATELLITE_LAYER, "visibility") === "visible"
    ? "satellite"
    : "map";
}

/** A MapLibre "error" event from the imagery (a bad or expired key, or Esri down). */
export function isSatelliteError(event: object): boolean {
  // MapLibre adds `sourceId` to errors from a source; its type does not declare it.
  return "sourceId" in event && event.sourceId === SATELLITE_SOURCE;
}

/**
 * When to give up on the imagery: `max` tile errors in a row while it is on (a bad or expired key
 * fails every tile). A tile that loads clears the count, and errors from tiles still in flight
 * after the user went back to the map are ignored. It gives up once.
 */
export function satelliteHealth(max: number): {
  /** An imagery tile failed; true exactly when it is time to give up. */
  error(shown: BaseLayer): boolean;
  /** An imagery tile loaded. */
  loaded(): void;
} {
  let inARow = 0;
  let gaveUp = false;
  return {
    error(shown) {
      if (gaveUp || shown !== "satellite") return false;
      inARow += 1;
      if (inARow < max) return false;
      gaveUp = true;
      return true;
    },
    loaded() {
      inARow = 0;
    },
  };
}

/** Where the imagery sits among `above` (layers that must draw over it), for the E2E tests. */
export function satellitePlacement(
  ids: readonly string[],
  above: readonly string[],
): "none" | "under" | "over" {
  const at = ids.indexOf(SATELLITE_LAYER);
  if (at < 0) return "none";
  return above.every((id) => !ids.includes(id) || ids.indexOf(id) > at) ? "under" : "over";
}
