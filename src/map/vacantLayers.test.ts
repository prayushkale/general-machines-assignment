// PK-64 (tests first): the "possibly vacant" lots on the map (spec 002 §S10 AC2): highlighted
// once zoomed in, the chosen one outlined, under the zone outline, and redrawn after a style load.
import type { Map as MapLibreMap } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import type { VacantLotCollection } from "../data/schemas.ts";
import {
  VACANT_FILL_LAYER,
  VACANT_LINE_LAYER,
  VACANT_MIN_ZOOM,
  VACANT_SELECTED_LAYER,
  lotClickOpens,
  syncVacantLots,
} from "./vacantLayers.ts";

interface FakeLayer {
  spec: { id: string; type: string; source: string; minzoom?: number; filter?: unknown };
  beforeId: string | undefined;
}

function fakeMap() {
  const sources = new Map<string, { data: unknown }>();
  const layers: FakeLayer[] = [];
  const filters = new Map<string, unknown>();
  const map = {
    getSource: (id: string) => {
      const s = sources.get(id);
      return s && { setData: (data: unknown) => (s.data = data) };
    },
    addSource: (id: string, spec: { data: unknown }) => {
      if (sources.has(id)) throw new Error(`source ${id} already exists`);
      sources.set(id, { data: spec.data });
    },
    getLayer: (id: string) => layers.find((l) => l.spec.id === id),
    addLayer: (spec: FakeLayer["spec"], beforeId?: string) => {
      if (layers.some((l) => l.spec.id === spec.id)) throw new Error(`layer ${spec.id} exists`);
      layers.push({ spec, beforeId });
    },
    setFilter: (id: string, filter: unknown) => filters.set(id, filter),
  };
  return { map: map as unknown as MapLibreMap, sources, layers, filters };
}

const LOTS: VacantLotCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { id: 1, osm: "way/1", kind: "construction" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [100.54, 13.745],
            [100.541, 13.745],
            [100.541, 13.746],
            [100.54, 13.745],
          ],
        ],
      },
    },
  ],
};

describe("syncVacantLots", () => {
  it("adds a fill, a dashed outline and a chosen-lot outline, shown only when zoomed in", () => {
    const { map, layers, sources } = fakeMap();
    syncVacantLots(map, LOTS, null, "zone-p5-outline");
    expect(layers.map((l) => l.spec.id)).toEqual([
      VACANT_FILL_LAYER,
      VACANT_LINE_LAYER,
      VACANT_SELECTED_LAYER,
    ]);
    for (const l of layers) {
      expect(l.beforeId).toBe("zone-p5-outline");
      expect(l.spec.minzoom).toBe(VACANT_MIN_ZOOM);
    }
    expect([...sources.values()][0]?.data).toBe(LOTS);
  });

  it("outlines only the chosen lot", () => {
    const { map, filters } = fakeMap();
    syncVacantLots(map, LOTS, 1, undefined);
    expect(filters.get(VACANT_SELECTED_LAYER)).toEqual(["==", ["get", "id"], 1]);
    syncVacantLots(map, LOTS, null, undefined);
    expect(filters.get(VACANT_SELECTED_LAYER)).toEqual(["==", ["get", "id"], -1]);
  });

  it("is safe to call again (every style load) and swaps the data in place", () => {
    const { map, layers, sources } = fakeMap();
    syncVacantLots(map, null, null, undefined);
    expect([...sources.values()][0]?.data).toEqual({ type: "FeatureCollection", features: [] });
    syncVacantLots(map, LOTS, null, undefined);
    expect(layers).toHaveLength(3);
    expect([...sources.values()][0]?.data).toBe(LOTS);
  });
});

describe("lotClickOpens (Stage 9: a click meant for the plot never opens a lot)", () => {
  const plot: [number, number][] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];
  const click = {
    drawMode: "idle" as const,
    onPeg: false,
    onEdge: false,
    walking: false,
    at: [5, 5] as const,
    plot,
  };

  it("opens the lot on a plain click", () => {
    expect(lotClickOpens(click)).toBe(true);
    // No plot being edited: inside its old corners does not matter.
    expect(lotClickOpens({ ...click, plot: [] })).toBe(true);
  });

  it("not while drawing, on a peg, or on a plot edge", () => {
    expect(lotClickOpens({ ...click, drawMode: "drawing" })).toBe(false);
    expect(lotClickOpens({ ...click, onPeg: true })).toBe(false);
    expect(lotClickOpens({ ...click, onEdge: true })).toBe(false);
  });

  it("not at street level, where a press on the map looks around (PK-103)", () => {
    expect(lotClickOpens({ ...click, walking: true })).toBe(false);
  });

  it("not inside the plot being edited, but yes outside it", () => {
    expect(lotClickOpens({ ...click, drawMode: "editing" })).toBe(false);
    expect(lotClickOpens({ ...click, drawMode: "editing", at: [20, 5] })).toBe(true);
  });
});
