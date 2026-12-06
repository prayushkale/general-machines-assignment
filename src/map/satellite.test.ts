// PK-65 AC1: the Map / Satellite toggle. Esri World Imagery as a raster layer under the city,
// behind a public, referrer-locked key; attribution with the layer; no key, no satellite.
import type { Map as MapLibreMap } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import {
  ESRI_ATTRIBUTION,
  ESRI_TILE_HOST,
  esriKey,
  isSatelliteError,
  readBaseLayer,
  SATELLITE_LAYER,
  SATELLITE_SOURCE,
  satelliteHealth,
  satellitePlacement,
  satelliteTileUrl,
  syncSatellite,
} from "./satellite.ts";

interface FakeLayer {
  spec: { id: string; type: string; source?: string; layout?: Record<string, unknown> };
  beforeId: string | undefined;
}

function fakeMap() {
  const sources = new Map<string, Record<string, unknown>>();
  const layers: FakeLayer[] = [];
  const layout = new Map<string, unknown>();
  const map = {
    getSource: (id: string) => sources.get(id),
    addSource: (id: string, spec: Record<string, unknown>) => {
      if (sources.has(id)) throw new Error(`source ${id} already exists`);
      sources.set(id, spec);
    },
    getLayer: (id: string) => layers.find((l) => l.spec.id === id),
    addLayer: (spec: FakeLayer["spec"], beforeId?: string) => {
      if (layers.some((l) => l.spec.id === spec.id)) throw new Error(`layer ${spec.id} exists`);
      layers.push({ spec, beforeId });
      for (const [k, v] of Object.entries(spec.layout ?? {})) layout.set(`${spec.id}.${k}`, v);
    },
    setLayoutProperty: (id: string, prop: string, value: unknown) =>
      layout.set(`${id}.${prop}`, value),
    getLayoutProperty: (id: string, prop: string) => layout.get(`${id}.${prop}`),
  };
  return { map: map as unknown as MapLibreMap, sources, layers, layout };
}

describe("esriKey", () => {
  it("reads VITE_ESRI_KEY, trimmed", () => {
    expect(esriKey({ VITE_ESRI_KEY: "  AAPTkey  " })).toBe("AAPTkey");
  });

  it("is null when the key is missing or blank, so the toggle stays hidden", () => {
    expect(esriKey({})).toBeNull();
    expect(esriKey({ VITE_ESRI_KEY: "" })).toBeNull();
    expect(esriKey({ VITE_ESRI_KEY: "   " })).toBeNull();
    expect(esriKey({ VITE_ESRI_KEY: 42 })).toBeNull();
  });
});

describe("satelliteTileUrl", () => {
  it("asks Esri's World Imagery for {z}/{y}/{x} tiles with the key as a token", () => {
    expect(satelliteTileUrl("AAPT k/ey")).toBe(
      `${ESRI_TILE_HOST}/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=AAPT%20k%2Fey`,
    );
    expect(ESRI_TILE_HOST).toBe("https://ibasemaps-api.arcgis.com");
  });
});

describe("syncSatellite", () => {
  it("adds the imagery under the given layer, hidden, with Esri's attribution", () => {
    const { map, sources, layers, layout } = fakeMap();
    syncSatellite(map, "KEY", "map", "zone-intro-bottom");
    const source = sources.get(SATELLITE_SOURCE);
    expect(source).toMatchObject({
      type: "raster",
      tiles: [satelliteTileUrl("KEY")],
      tileSize: 256,
      attribution: ESRI_ATTRIBUTION,
    });
    expect(ESRI_ATTRIBUTION).toContain("Powered by Esri");
    expect(ESRI_ATTRIBUTION).toContain("Source: Esri");
    expect(layers).toEqual([
      expect.objectContaining({
        beforeId: "zone-intro-bottom",
        spec: expect.objectContaining({ id: SATELLITE_LAYER, type: "raster" }) as unknown,
      }),
    ]);
    expect(layout.get(`${SATELLITE_LAYER}.visibility`)).toBe("none");
    expect(readBaseLayer(map)).toBe("map");
  });

  it("shows and hides the existing layer without adding it twice", () => {
    const { map, layers } = fakeMap();
    syncSatellite(map, "KEY", "map", "below");
    syncSatellite(map, "KEY", "satellite", "below");
    expect(readBaseLayer(map)).toBe("satellite");
    syncSatellite(map, "KEY", "map", "below");
    expect(readBaseLayer(map)).toBe("map");
    expect(layers).toHaveLength(1);
  });

  it("adds nothing without a key, and the map stays the base layer", () => {
    const { map, sources, layers } = fakeMap();
    syncSatellite(map, null, "satellite", "below");
    expect(sources.size).toBe(0);
    expect(layers).toHaveLength(0);
    expect(readBaseLayer(map)).toBe("map");
  });
});

describe("isSatelliteError", () => {
  it("tells the imagery's tile errors apart from the basemap's", () => {
    expect(isSatelliteError({ sourceId: SATELLITE_SOURCE })).toBe(true);
    expect(isSatelliteError({ sourceId: "openmaptiles" })).toBe(false);
    expect(isSatelliteError({})).toBe(false);
  });
});

describe("satelliteHealth (Stage 9)", () => {
  it("gives up once, on the third error in a row while the imagery is on", () => {
    const health = satelliteHealth(3);
    expect(health.error("satellite")).toBe(false);
    expect(health.error("satellite")).toBe(false);
    expect(health.error("satellite")).toBe(true);
    // Tiles still in flight keep failing: it has already given up, so not again.
    expect(health.error("satellite")).toBe(false);
  });

  it("a tile that loads clears the count: scattered network blips are not a bad key", () => {
    const health = satelliteHealth(3);
    health.error("satellite");
    health.error("satellite");
    health.loaded();
    expect(health.error("satellite")).toBe(false);
    expect(health.error("satellite")).toBe(false);
    expect(health.error("satellite")).toBe(true);
  });

  it("ignores errors from tiles that fail after the user went back to the map", () => {
    const health = satelliteHealth(3);
    for (let i = 0; i < 5; i++) expect(health.error("map")).toBe(false);
    expect(health.error("satellite")).toBe(false);
  });
});

describe("satellitePlacement (for the E2E tests)", () => {
  const above = ["site-roads", "zone-intro", "envelope"];
  it("is 'under' when every layer that must cover it is above it", () => {
    expect(
      satellitePlacement(["bg", SATELLITE_LAYER, "site-roads", "zone-intro", "envelope"], above),
    ).toBe("under");
    // A layer that is not there (no city yet) does not count.
    expect(satellitePlacement(["bg", SATELLITE_LAYER, "envelope"], above)).toBe("under");
  });
  it("is 'over' when any of them is below it, and 'none' without the layer", () => {
    expect(satellitePlacement(["bg", "site-roads", SATELLITE_LAYER, "envelope"], above)).toBe(
      "over",
    );
    expect(satellitePlacement(["bg", "site-roads"], above)).toBe("none");
  });
});
