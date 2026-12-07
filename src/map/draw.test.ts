// Story 6 (T067): what the draw layer puts on the map, as plain GeoJSON (no MapLibre needed).
import type { LayerSpecification, Map as MapLibreMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LngLat } from "../domain/index.ts";
import { createDrawControl, drawFeatures, midHandle, midpoints, peg, snapIndex } from "./draw.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

const C: LngLat[] = [
  [100.54, 13.74],
  [100.541, 13.74],
  [100.541, 13.741],
  [100.54, 13.741],
];

describe("drawFeatures", () => {
  it("nothing when idle", () => {
    expect(
      drawFeatures({ mode: "idle", corners: C, invalid: false, frontageEdge: 0 }).features,
    ).toEqual([]);
  });

  it("drawing: an open outline through the corners so far", () => {
    const f = drawFeatures({
      mode: "drawing",
      corners: C.slice(0, 3),
      invalid: false,
      frontageEdge: 0,
    });
    expect(f.features).toHaveLength(1);
    expect(f.features[0]).toMatchObject({
      properties: { kind: "outline", invalid: false },
      geometry: { type: "LineString", coordinates: C.slice(0, 3) },
    });
  });

  it("editing: a closed outline plus one pickable feature per edge, the road edge marked", () => {
    const f = drawFeatures({ mode: "editing", corners: C, invalid: true, frontageEdge: 2 });
    expect(f.features[0]).toMatchObject({
      properties: { kind: "outline", invalid: true },
      geometry: { coordinates: [...C, C[0]] },
    });
    expect(f.features.slice(1).map((e) => e.properties)).toEqual([
      { kind: "edge", edge: 0, frontage: false },
      { kind: "edge", edge: 1, frontage: false },
      { kind: "edge", edge: 2, frontage: true },
      { kind: "edge", edge: 3, frontage: false },
    ]);
    const last = f.features.find((e) => e.properties.kind === "edge" && e.properties.edge === 3);
    expect(last?.geometry.coordinates).toEqual([C[3], C[0]]);
  });
});

describe("drawFeatures: the parallelogram preview (PK-59 AC2)", () => {
  const D: LngLat = [100.54, 13.741];
  it("three corners and a preview D: a faded dashed C → D → A line and a point at D", () => {
    const f = drawFeatures({
      mode: "drawing",
      corners: C.slice(0, 3),
      invalid: false,
      frontageEdge: 0,
      preview: D,
    });
    expect(f.features).toHaveLength(3);
    expect(f.features[1]).toMatchObject({
      properties: { kind: "preview" },
      geometry: { type: "LineString", coordinates: [C[2], D, C[0]] },
    });
    expect(f.features[2]).toMatchObject({
      properties: { kind: "preview" },
      geometry: { type: "Point", coordinates: D },
    });
  });

  it("no preview: only the outline (a 4th corner replaces it)", () => {
    const f = drawFeatures({
      mode: "drawing",
      corners: C,
      invalid: false,
      frontageEdge: 0,
      preview: null,
    });
    expect(f.features.map((x) => x.properties.kind)).toEqual(["outline"]);
  });
});

/** Just enough of a MapLibre map for the draw control's layers and events. */
function fakeMap(setData: () => Promise<void> = () => Promise.resolve()) {
  const layers = new Map<string, LayerSpecification>();
  const sources = new Set<string>();
  const map = {
    on: vi.fn<(...args: unknown[]) => void>(),
    off: vi.fn<(...args: unknown[]) => void>(),
    getSource: (id: string) => (sources.has(id) ? { setData } : undefined),
    addSource: (id: string) => sources.add(id),
    getLayer: (id: string) => layers.get(id),
    addLayer: (layer: LayerSpecification) => layers.set(layer.id, layer),
    getCanvas: () => ({ style: {} }),
    doubleClickZoom: { enable: vi.fn(), disable: vi.fn() },
  };
  return { map, layers, asMap: map as unknown as MapLibreMap };
}

const handlers = {
  onAddCorner: vi.fn(),
  onConfirm: vi.fn(),
  onMoveCorner: vi.fn(),
  onDragStart: vi.fn(),
  onDragEnd: vi.fn(),
  onPickEdge: vi.fn(),
  onInsertCorner: vi.fn(),
  onRemoveCorner: vi.fn(),
};

describe("createDrawControl (Stage 9)", () => {
  it("draws the chosen road edge as a 4 px ink dash (B1, DESIGN §10)", () => {
    const { layers, asMap } = fakeMap();
    createDrawControl(asMap, handlers).restyle();
    const frontage = layers.get("draw-frontage");
    expect(frontage).toMatchObject({
      type: "line",
      source: "draw",
      filter: ["all", ["==", ["get", "kind"], "edge"], ["get", "frontage"]],
      paint: { "line-color": "#14181b", "line-width": 4 },
    });
    expect(frontage).toHaveProperty(["paint", "line-dasharray"]);
  });

  it("draws the parallelogram preview faded and dashed, with a faded corner at D (PK-59)", () => {
    const { layers, asMap } = fakeMap();
    createDrawControl(asMap, handlers).restyle();
    const line = layers.get("draw-preview");
    expect(line).toMatchObject({
      type: "line",
      filter: ["all", ["==", ["get", "kind"], "preview"], ["==", ["geometry-type"], "LineString"]],
    });
    expect(line).toHaveProperty(["paint", "line-dasharray"]);
    expect(line).toHaveProperty(["paint", "line-opacity"]);
    const corner = layers.get("draw-preview-corner");
    expect(corner).toMatchObject({
      type: "circle",
      filter: ["all", ["==", ["get", "kind"], "preview"], ["==", ["geometry-type"], "Point"]],
    });
    expect(corner).toHaveProperty(["paint", "circle-opacity"]);
  });

  it("destroy removes every map listener it added, hover included", () => {
    const { map, asMap } = fakeMap();
    createDrawControl(asMap, handlers).destroy();
    expect(map.on).toHaveBeenCalledTimes(4);
    for (const args of map.on.mock.calls) expect(map.off).toHaveBeenCalledWith(...args);
  });

  it("a failed source update is logged with context, never unhandled", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { asMap } = fakeMap(() => Promise.reject(new Error("worker gone")));
    const control = createDrawControl(asMap, handlers);
    control.restyle();
    control.set({ mode: "idle", corners: [], invalid: false, frontageEdge: 0 });
    await Promise.resolve();
    await Promise.resolve();
    expect(error).toHaveBeenCalledWith(expect.stringContaining("[draw]"), expect.any(Error));
  });
});

describe("survey pegs (Stage 9 nit)", () => {
  it("while drawing, corner 1 closes the plot and says so; the others are not tab stops", () => {
    const first = peg(0, "drawing");
    expect(first.getAttribute("aria-label")).toBe("Corner 1, close the plot");
    expect(first.tabIndex).toBe(0);
    expect(peg(1, "drawing").tabIndex).toBe(-1);
  });

  it("while drawing, corner 1 is the larger, pulsing close target (PK-59 AC1)", () => {
    expect(peg(0, "drawing").classList.contains("survey-peg--first")).toBe(true);
    expect(peg(1, "drawing").classList.contains("survey-peg--first")).toBe(false);
    expect(peg(0, "editing").classList.contains("survey-peg--first")).toBe(false);
  });

  it("with 3 corners, corner 1 says closing completes the parallelogram (PK-59 review)", () => {
    expect(peg(0, "drawing", 3).getAttribute("aria-label")).toBe(
      "Corner 1, complete the parallelogram",
    );
    expect(peg(0, "drawing", 5).getAttribute("aria-label")).toBe("Corner 1, close the plot");
  });

  it("while editing, pegs are tab stops that say how to move and remove them (PK-51 AC5)", () => {
    const p = peg(2, "editing", 5);
    expect(p.getAttribute("aria-label")).toBe("Corner 3");
    expect(p.title).toBe("Drag or use arrow keys to move; right-click or Delete removes");
    expect(p.tabIndex).toBe(0);
    // Three corners: none can go.
    expect(peg(2, "editing", 3).title).toBe("Drag or use arrow keys to move");
  });
});

describe("mid-edge handles and snapping (PK-51)", () => {
  it("one handle per edge, at the edge's middle, the closing edge included", () => {
    const m = midpoints(C);
    expect(m).toHaveLength(4);
    expect(m[0]?.[0]).toBeCloseTo(100.5405, 9);
    expect(m[0]?.[1]).toBeCloseTo(13.74, 9);
    expect(m[3]?.[0]).toBeCloseTo(100.54, 9);
    expect(m[3]?.[1]).toBeCloseTo(13.7405, 9);
  });

  it("a handle is a tab stop that names the two corners it goes between (AC5)", () => {
    const h = midHandle(1, 4);
    expect(h.getAttribute("aria-label")).toBe("Add a corner between corners 2 and 3");
    expect(midHandle(3, 4).getAttribute("aria-label")).toBe("Add a corner between corners 4 and 1");
    expect(h.tabIndex).toBe(0);
    // A peg class: clicks on it are not map clicks, and never open a lot.
    expect(h.classList.contains("survey-peg")).toBe(true);
    expect(h.classList.contains("survey-peg--mid")).toBe(true);
  });

  it("snaps to the nearest corner within 8 px, never to the one skipped (AC2)", () => {
    const corners: [number, number][] = [
      [0, 0],
      [105, 104],
      [103, 100],
    ];
    expect(snapIndex([100, 100], corners)).toBe(2);
    expect(snapIndex([100, 100], corners, 2)).toBe(1);
    expect(snapIndex([100, 100], corners, 2, 1)).toBeNull();
    expect(snapIndex([50, 50], corners)).toBeNull();
    expect(snapIndex([7.9, 0], corners)).toBe(0);
    expect(snapIndex([8.1, 0], corners)).toBeNull();
  });
});
