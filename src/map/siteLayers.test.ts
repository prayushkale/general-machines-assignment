// T060: the surrounding city on the map (Story 5 AC1, AC2). A fake map records what syncSiteLayers
// asks MapLibre to do: road-name labels, the hidden-building filter, redraws after a style reload.
// PK-62: the neighbours' look (flat footprints in Plan; Solid / Ghost / Off in 3D).
import type { Map as MapLibreMap } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import type { SiteData } from "../data/loaders.ts";
import {
  neighboursLook,
  readNeighboursLook,
  setCityOverImagery,
  setNeighboursLook,
  syncSiteLayers,
} from "./siteLayers.ts";

interface FakeLayer {
  spec: { id: string; type: string; layout?: Record<string, unknown>; filter?: unknown };
  beforeId: string | undefined;
}

function fakeMap({ glyphs = true } = {}) {
  const sources = new Map<string, { data: unknown; setDataCalls: number }>();
  const layers: FakeLayer[] = [];
  const filters = new Map<string, unknown>();
  const layout = new Map<string, unknown>();
  const paint = new Map<string, unknown>();
  let sky: unknown = null;
  let light: unknown = null;
  const map = {
    getStyle: () => (glyphs ? { glyphs: "https://example.test/{fontstack}/{range}.pbf" } : {}),
    getSource: (id: string) => {
      const s = sources.get(id);
      return (
        s && {
          setData: (data: unknown) => {
            s.data = data;
            s.setDataCalls += 1;
          },
        }
      );
    },
    addSource: (id: string, spec: { data: unknown }) => {
      if (sources.has(id)) throw new Error(`source ${id} already exists`);
      sources.set(id, { data: spec.data, setDataCalls: 0 });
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
    setPaintProperty: (id: string, prop: string, value: unknown) =>
      paint.set(`${id}.${prop}`, value),
    setLayoutProperty: (id: string, prop: string, value: unknown) =>
      layout.set(`${id}.${prop}`, value),
    getLayoutProperty: (id: string, prop: string) => layout.get(`${id}.${prop}`),
    getPaintProperty: (id: string, prop: string) => paint.get(`${id}.${prop}`),
    setSky: (spec: unknown) => {
      sky = spec;
    },
    setLight: (spec: unknown) => {
      light = spec;
    },
  };
  return {
    map: map as unknown as MapLibreMap,
    sources,
    layers,
    filters,
    layout,
    paint,
    getSky: () => sky,
    getLight: () => light,
  };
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
const OPTS = { beforeId: "envelope", fadeMs: 0, look: "solid" as const };

describe("syncSiteLayers", () => {
  it("adds roads, buildings and road-name labels, all beneath the envelope", () => {
    const { map, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    expect(layers.map((l) => l.spec.id)).toEqual([
      "site-roads",
      "site-footprints",
      "site-outlines",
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
      { beforeId: "zone", labelBeforeId: "envelope", fadeMs: 0, look: "solid" },
    );
    const before = Object.fromEntries(layers.map((l) => [l.spec.id, l.beforeId]));
    expect(before).toEqual({
      "site-roads": "zone",
      "site-footprints": "zone",
      "site-outlines": "zone",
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

  it("hides the buildings on the plot by id, in every look (extrusion, footprint, outline)", () => {
    const { map, filters } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set([3, 7]) }, OPTS);
    for (const id of ["site-buildings", "site-footprints", "site-outlines"]) {
      expect(filters.get(id)).toEqual(["!", ["in", ["id"], ["literal", [3, 7]]]]);
    }
    syncSiteLayers(map, { data: DATA, hidden: new Set([9]) }, OPTS);
    expect(filters.get("site-buildings")).toEqual(["!", ["in", ["id"], ["literal", [9]]]]);
  });

  it("calling again updates in place; setData runs only on the source whose GeoJSON changed", () => {
    const { map, sources, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    // Changing only roads does not re-upload buildings.
    const nextRoads: SiteData = { ...DATA, roads: { ...fc, features: [] } };
    syncSiteLayers(map, { data: nextRoads, hidden: new Set() }, OPTS);
    expect(layers).toHaveLength(5);
    expect(sources.get("site-roads")?.data).toBe(nextRoads.roads);
    expect(sources.get("site-roads")?.setDataCalls).toBe(1);
    expect(sources.get("site-buildings")?.setDataCalls).toBe(0);
    // Switching building tiles (PK-50) does not re-upload roads.
    const nextBuildings: SiteData = { ...nextRoads, buildings: { ...fc, features: [] } };
    syncSiteLayers(map, { data: nextBuildings, hidden: new Set([1]) }, OPTS);
    expect(sources.get("site-buildings")?.data).toBe(nextBuildings.buildings);
    expect(sources.get("site-buildings")?.setDataCalls).toBe(1);
    expect(sources.get("site-roads")?.setDataCalls).toBe(1);
  });

  it("null removes every layer and source; a later call (e.g. after a style reload) re-adds them", () => {
    const { map, sources, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    syncSiteLayers(map, null, OPTS);
    expect(layers).toHaveLength(0);
    expect(sources.size).toBe(0);
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    expect(layers).toHaveLength(5);
    expect(sources.size).toBe(2);
  });
});

describe("PK-62: the neighbours' look", () => {
  it("Plan always shows flat footprints; 3D follows the Neighbours setting", () => {
    expect(neighboursLook("plan", "solid")).toBe("flat");
    expect(neighboursLook("plan", "ghost")).toBe("flat");
    expect(neighboursLook("plan", "off")).toBe("flat");
    expect(neighboursLook("3d", "solid")).toBe("solid");
    expect(neighboursLook("3d", "ghost")).toBe("ghost");
    expect(neighboursLook("3d", "off")).toBe("off");
  });

  const shown = (layout: Map<string, unknown>, id: string) => layout.get(`${id}.visibility`);

  it("flat: no extrusions, light-grey footprints on the ground", () => {
    const { map, layout, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, { ...OPTS, look: "flat" });
    expect(shown(layout, "site-buildings")).toBe("none");
    expect(shown(layout, "site-footprints")).toBe("visible");
    expect(shown(layout, "site-outlines")).toBe("none");
    const fill = layers.find((l) => l.spec.id === "site-footprints")?.spec as unknown as {
      type: string;
      paint: Record<string, unknown>;
    };
    expect(fill.type).toBe("fill");
    expect(fill.paint["fill-color"]).toBe("#D5DAD8");
  });

  it("PK-102 AC3: solid: fully opaque extrusions (100 %), no outline", () => {
    const { map, layout, paint } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    expect(shown(layout, "site-buildings")).toBe("visible");
    expect(paint.get("site-buildings.fill-extrusion-opacity")).toBe(1);
    expect(shown(layout, "site-footprints")).toBe("none");
    expect(shown(layout, "site-outlines")).toBe("none");
  });

  it("PK-102 AC3: ghost: see-through extrusions at 50 % with a footprint outline", () => {
    const { map, layout, paint, layers } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, { ...OPTS, look: "ghost" });
    expect(shown(layout, "site-buildings")).toBe("visible");
    expect(paint.get("site-buildings.fill-extrusion-opacity")).toBe(0.5);
    expect(shown(layout, "site-outlines")).toBe("visible");
    expect(layers.find((l) => l.spec.id === "site-outlines")?.spec.type).toBe("line");
    expect(shown(layout, "site-footprints")).toBe("none");
  });

  it("off: no neighbours at all; roads and names stay", () => {
    const { map, layout } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, { ...OPTS, look: "off" });
    for (const id of ["site-buildings", "site-footprints", "site-outlines"]) {
      expect(shown(layout, id)).toBe("none");
    }
    expect(layout.get("site-roads.visibility")).toBeUndefined();
  });

  it("setNeighboursLook switches an existing city without re-adding it, and is a no-op without one", () => {
    const { map, layout, paint, layers } = fakeMap();
    setNeighboursLook(map, "ghost");
    expect(layout.size).toBe(0);
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    setNeighboursLook(map, "ghost");
    expect(layers).toHaveLength(5);
    expect(paint.get("site-buildings.fill-extrusion-opacity")).toBe(0.5);
    setNeighboursLook(map, "flat");
    expect(shown(layout, "site-buildings")).toBe("none");
    expect(shown(layout, "site-footprints")).toBe("visible");
  });

  it("readNeighboursLook reports what the layers show, not what was asked for", () => {
    const { map, layout } = fakeMap();
    expect(readNeighboursLook(map)).toBe("none");
    for (const look of ["flat", "solid", "ghost", "off"] as const) {
      syncSiteLayers(map, { data: DATA, hidden: new Set() }, { ...OPTS, look });
      expect(readNeighboursLook(map)).toBe(look);
    }
    // A layer left in the wrong state shows up as a different look.
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, { ...OPTS, look: "flat" });
    layout.set("site-buildings.visibility", "visible");
    expect(readNeighboursLook(map)).toBe("mixed");
  });

  it("PK-65: over satellite imagery the flat footprints and road lines fade, so the photo shows", () => {
    const { map, paint } = fakeMap();
    setCityOverImagery(map, true); // no city yet: nothing to change, no throw
    expect(paint.size).toBe(0);
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    setCityOverImagery(map, true);
    expect(paint.get("site-footprints.fill-opacity")).toBeLessThanOrEqual(0.3);
    expect(paint.get("site-roads.line-opacity")).toBeLessThanOrEqual(0.5);
    setCityOverImagery(map, false);
    expect(paint.get("site-footprints.fill-opacity")).toBe(1);
    expect(paint.get("site-roads.line-opacity")).toBe(1);
  });

  it("T093: sets monsoon haze into --bg-stage and uses --city-top roofs with vertical wall shading", () => {
    const { map, layers, getSky, getLight } = fakeMap();
    syncSiteLayers(map, { data: DATA, hidden: new Set() }, OPTS);
    expect(getSky()).toMatchObject({
      "fog-color": "#E6EAE8",
      "horizon-color": "#E6EAE8",
    });
    expect(getLight()).toBeTruthy();
    const buildings = layers.find((l) => l.spec.id === "site-buildings")?.spec as unknown as {
      paint: Record<string, unknown>;
    };
    expect(buildings.paint["fill-extrusion-color"]).toBe("#ECEFED");
    expect(buildings.paint["fill-extrusion-vertical-gradient"]).toBe(true);
  });
});
