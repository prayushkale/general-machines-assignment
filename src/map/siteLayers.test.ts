// T060: the surrounding city on the map (Story 5 AC1, AC2). A fake map records what syncSiteLayers
// asks MapLibre to do: road-name labels, the hidden-building filter, redraws after a style reload.
import type { Map as MapLibreMap } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import type { SiteData } from "../data/loaders.ts";
import { syncSiteLayers } from "./siteLayers.ts";

interface FakeLayer {
  spec: { id: string; type: string; layout?: Record<string, unknown>; filter?: unknown };
  beforeId: string | undefined;
}

function fakeMap({ glyphs = true } = {}) {
  const sources = new Map<string, { data: unknown }>();
  const layers: FakeLayer[] = [];
  const filters = new Map<string, unknown>();
  const map = {
    getStyle: () => (glyphs ? { glyphs: "https://example.test/{fontstack}/{range}.pbf" } : {}),
    getSource: (id: string) => {
      const s = sources.get(id);
      return s && { setData: (data: unknown) => (s.data = data) };
    },
    addSource: (id: string, spec: { data: unknown }) => {
      if (sources.has(id)) throw new Error(`source ${id} already exists`);
      sources.set(id, { data: spec.data });
    },
    removeSource: (id: string) => sources.delete(id),
    getLayer: (id: string) => layers.find((l) => l.spec.id === id),
    addLayer: (spec: FakeLayer["spec"], beforeId?: string) => {
      if (layers.some((l) => l.spec.id === spec.id)) throw new Error(`layer ${spec.id} exists`);
      layers.push({ spec, beforeId });
    },
    removeLayer: (id: string) =>
      layers.splice(
        layers.findIndex((l) => l.spec.id === id),
        1,
      ),
    setFilter: (id: string, filter: unknown) => filters.set(id, filter),
    setPaintProperty: () => undefined,
  };
  return { map: map as unknown as MapLibreMap, sources, layers, filters };
}

const fc = {
  type: "FeatureCollection" as const,
  bbox: [0, 0, 1, 1] as [number, number, number, number],
};
const DATA: SiteData = {
  bbox: fc.bbox,
  buildings: { ...fc, features: [] },
  roads: { ...fc, features: [] },
};
const OPTS = { beforeId: "envelope", fadeMs: 0 };

describe("syncSiteLayers", () => {
  it("adds roads, buildings and road-name labels, all beneath the envelope", () => {
    const { map, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    expect(layers.map((l) => l.spec.id)).toEqual([
      "site-roads",
      "site-buildings",
      "site-road-names",
    ]);
    expect(layers.every((l) => l.beforeId === "envelope")).toBe(true);
  });

  it("PK-61: road names can sit higher than the city, above the zone outline", () => {
    const { map, layers } = fakeMap();
    syncSiteLayers(
      map,
      { data: DATA, hidden: new Set() },
      { beforeId: "zone", labelBeforeId: "envelope", fadeMs: 0 },
    );
    const before = Object.fromEntries(layers.map((l) => [l.spec.id, l.beforeId]));
    expect(before).toEqual({
      "site-roads": "zone",
      "site-buildings": "zone",
      "site-road-names": "envelope",
    });
  });

  it("labels roads by English name, else Thai name, and only roads that have one", () => {
    const { map, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    const labels = layers.find((l) => l.spec.id === "site-road-names")?.spec;
    expect(labels?.layout?.["text-field"]).toEqual([
      "coalesce",
      ["get", "name"],
      ["get", "nameTh"],
    ]);
    expect(labels?.filter).toEqual(["any", ["has", "name"], ["has", "nameTh"]]);
  });

  it("adds no labels when the style has no glyphs (the plain-haze fallback)", () => {
    const { map, layers } = fakeMap({ glyphs: false });
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    expect(layers.map((l) => l.spec.id)).not.toContain("site-road-names");
  });

  it("hides the buildings on the plot by id", () => {
    const { map, filters } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set([3, 7]) }, OPTS);
    expect(filters.get("site-buildings")).toEqual(["!", ["in", ["id"], ["literal", [3, 7]]]]);
    syncSiteLayers(map, { data: DATA, hidden: new Set([9]) }, OPTS);
    expect(filters.get("site-buildings")).toEqual(["!", ["in", ["id"], ["literal", [9]]]]);
  });

  it("calling again updates in place; new data replaces the old on both sources", () => {
    const { map, sources, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    const next: SiteData = { ...DATA, roads: { ...fc, features: [] } };
    syncSiteLayers(map, { data: next, hidden: new Set() }, OPTS);
    expect(layers).toHaveLength(3);
    expect(sources.get("site-roads")?.data).toBe(next.roads);
    expect(sources.get("site-buildings")?.data).toBe(next.buildings);
  });

  it("null removes every layer and source; a later call (e.g. after a style reload) re-adds them", () => {
    const { map, sources, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    syncSiteLayers(map, null, OPTS);
    expect(layers).toHaveLength(0);
    expect(sources.size).toBe(0);
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    expect(layers).toHaveLength(3);
    expect(sources.size).toBe(2);
  });
});
