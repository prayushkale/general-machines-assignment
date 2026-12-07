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
  readVacantLotsLook,
  setVacantLotsLook,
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
  const layout = new Map<string, unknown>();
  const paint = new Map<string, unknown>();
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
    setPaintProperty: (id: string, prop: string, value: unknown) =>
      paint.set(`${id}.${prop}`, value),
    setLayoutProperty: (id: string, prop: string, value: unknown) =>
      layout.set(`${id}.${prop}`, value),
    getLayoutProperty: (id: string, prop: string) => layout.get(`${id}.${prop}`),
    getPaintProperty: (id: string, prop: string) => paint.get(`${id}.${prop}`),
  };
  return { map: map as unknown as MapLibreMap, sources, layers, filters, layout, paint };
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

const MAP_LOOK = { imagery: false, drawing: false };

describe("syncVacantLots", () => {
  it("adds a fill, a dashed outline and a chosen-lot outline, shown only when zoomed in", () => {
    const { map, layers, sources } = fakeMap();
    syncVacantLots(map, LOTS, null, "zone-p5-outline", MAP_LOOK);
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
    syncVacantLots(map, LOTS, 1, undefined, MAP_LOOK);
    expect(filters.get(VACANT_SELECTED_LAYER)).toEqual(["==", ["get", "id"], 1]);
    syncVacantLots(map, LOTS, null, undefined, MAP_LOOK);
    expect(filters.get(VACANT_SELECTED_LAYER)).toEqual(["==", ["get", "id"], -1]);
  });

  it("is safe to call again (every style load) and swaps the data in place", () => {
    const { map, layers, sources } = fakeMap();
    syncVacantLots(map, null, null, undefined, MAP_LOOK);
    expect([...sources.values()][0]?.data).toEqual({ type: "FeatureCollection", features: [] });
    syncVacantLots(map, LOTS, null, undefined, MAP_LOOK);
    expect(layers).toHaveLength(3);
    expect([...sources.values()][0]?.data).toBe(LOTS);
  });
});

/** The last value of a paint property, as a zoom fade's full value when it is one. */
function full(value: unknown): unknown {
  return Array.isArray(value) && value[0] === "interpolate" ? value.at(-1) : value;
}

describe("PK-102: the lots' look over satellite imagery and while drawing", () => {
  const LOT_LAYERS = [VACANT_FILL_LAYER, VACANT_LINE_LAYER, VACANT_SELECTED_LAYER];

  it("AC1: over satellite the lots turn bright amber at 0.55 with a crisp 2.5 px border", () => {
    const { map, paint } = fakeMap();
    syncVacantLots(map, LOTS, null, undefined, { imagery: true, drawing: false });
    expect(paint.get(`${VACANT_FILL_LAYER}.fill-color`)).toBe("#f59e0b");
    expect(full(paint.get(`${VACANT_FILL_LAYER}.fill-opacity`))).toBe(0.55);
    expect(paint.get(`${VACANT_LINE_LAYER}.line-color`)).toBe("#f59e0b");
    expect(paint.get(`${VACANT_LINE_LAYER}.line-width`)).toBe(2.5);
    // Crisp: the dashes unset, so a solid line (MapLibre's default), not the map's dashes.
    expect(paint.has(`${VACANT_LINE_LAYER}.line-dasharray`)).toBe(true);
    expect(paint.get(`${VACANT_LINE_LAYER}.line-dasharray`)).toBeUndefined();
    expect(readVacantLotsLook(map)).toBe("imagery");
  });

  it("AC1: back on the map the lots return to the subtle dashed ochre", () => {
    const { map, paint } = fakeMap();
    syncVacantLots(map, LOTS, null, undefined, { imagery: true, drawing: false });
    setVacantLotsLook(map, MAP_LOOK);
    expect(paint.get(`${VACANT_FILL_LAYER}.fill-color`)).toBe("#8a5300");
    expect(full(paint.get(`${VACANT_FILL_LAYER}.fill-opacity`))).toBe(0.22);
    expect(paint.get(`${VACANT_LINE_LAYER}.line-color`)).toBe("#8a5300");
    expect(paint.get(`${VACANT_LINE_LAYER}.line-width`)).toBe(1.5);
    expect(paint.get(`${VACANT_LINE_LAYER}.line-dasharray`)).toEqual([2, 1.5]);
    expect(readVacantLotsLook(map)).toBe("map");
  });

  it("AC2: while drawing every lot layer is hidden, and shown again after", () => {
    const { map, layout } = fakeMap();
    syncVacantLots(map, LOTS, 1, undefined, { imagery: false, drawing: true });
    for (const id of LOT_LAYERS) expect(layout.get(`${id}.visibility`)).toBe("none");
    expect(readVacantLotsLook(map)).toBe("hidden");
    setVacantLotsLook(map, { imagery: true, drawing: false });
    for (const id of LOT_LAYERS) expect(layout.get(`${id}.visibility`)).toBe("visible");
    expect(readVacantLotsLook(map)).toBe("imagery");
  });

  it("reads 'mixed' when the border does not match the fill (a rejected line style)", () => {
    const { map, paint } = fakeMap();
    syncVacantLots(map, LOTS, null, undefined, { imagery: true, drawing: false });
    paint.set(`${VACANT_LINE_LAYER}.line-width`, 1.5);
    expect(readVacantLotsLook(map)).toBe("mixed");
    setVacantLotsLook(map, MAP_LOOK);
    paint.set(`${VACANT_LINE_LAYER}.line-color`, "#f59e0b");
    expect(readVacantLotsLook(map)).toBe("mixed");
  });

  it("reads 'mixed' when only some lot layers are hidden, or one is missing", () => {
    const { map, layout, layers } = fakeMap();
    syncVacantLots(map, LOTS, null, undefined, MAP_LOOK);
    layout.set(`${VACANT_SELECTED_LAYER}.visibility`, "none");
    expect(readVacantLotsLook(map)).toBe("mixed");
    layout.set(`${VACANT_SELECTED_LAYER}.visibility`, "visible");
    layers.splice(
      layers.findIndex((l) => l.spec.id === VACANT_LINE_LAYER),
      1,
    );
    expect(readVacantLotsLook(map)).toBe("mixed");
  });

  it("setVacantLotsLook is a no-op before the lots are on the map", () => {
    const { map, layout, paint } = fakeMap();
    setVacantLotsLook(map, { imagery: true, drawing: true });
    expect(layout.size + paint.size).toBe(0);
    expect(readVacantLotsLook(map)).toBe("none");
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
