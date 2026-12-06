// Plot drawing on the map (Story 6, T067; built in-house on MapLibre, user decision 2026-12-06,
// instead of Terra Draw: AC4 needs a crossing outline kept and drawn red, AC5 needs our own
// Confirm). Clicks add corners while drawing; in editing the corners are survey-peg markers
// (PK-59: 12 px ink circles with a white ring) that drag, and clicking an edge makes it the road
// edge. With exactly 3 corners a faded dashed 4th corner previews the parallelogram (PK-59).
import {
  Marker,
  type FilterSpecification,
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapMouseEvent,
} from "maplibre-gl";
import type { LngLat } from "../domain/index.ts";

export interface DrawView {
  mode: "idle" | "drawing" | "editing";
  corners: readonly LngLat[];
  /** The current outline fails a check (crossing edges): drawn as a red dash (AC4). */
  invalid: boolean;
  frontageEdge: number;
  /** While drawing 3 corners: the parallelogram's 4th corner D, previewed faded and dashed. */
  preview?: LngLat | null;
}

interface OutlineProps {
  kind: "outline";
  invalid: boolean;
}
interface EdgeProps {
  kind: "edge";
  edge: number;
  frontage: boolean;
}
interface PreviewProps {
  kind: "preview";
}
type DrawProps = OutlineProps | EdgeProps | PreviewProps;
type DrawFeature = {
  type: "Feature";
  properties: DrawProps;
  geometry:
    | { type: "LineString"; coordinates: [number, number][] }
    | { type: "Point"; coordinates: [number, number] };
};

const xy = (p: LngLat): [number, number] => [p[0], p[1]];
const line = (props: DrawProps, points: readonly LngLat[]): DrawFeature => ({
  type: "Feature",
  properties: props,
  geometry: { type: "LineString", coordinates: points.map(xy) },
});

/** The draw layer's GeoJSON: the outline so far, and in editing one pickable line per edge. */
export function drawFeatures(view: DrawView): {
  type: "FeatureCollection";
  features: DrawFeature[];
} {
  const { mode, corners, invalid, frontageEdge, preview } = view;
  if (mode === "idle" || corners.length === 0) return { type: "FeatureCollection", features: [] };
  if (mode === "drawing") {
    const outline = line({ kind: "outline", invalid }, [...corners]);
    const [a, , c] = corners;
    if (!preview || corners.length !== 3 || !a || !c) {
      return { type: "FeatureCollection", features: [outline] };
    }
    return {
      type: "FeatureCollection",
      features: [
        outline,
        line({ kind: "preview" }, [c, preview, a]),
        {
          type: "Feature",
          properties: { kind: "preview" },
          geometry: { type: "Point", coordinates: xy(preview) },
        },
      ],
    };
  }
  const first = corners[0] as LngLat;
  const edges = corners.map((a, i) =>
    line({ kind: "edge", edge: i, frontage: i === frontageEdge }, [
      a,
      corners[(i + 1) % corners.length] as LngLat,
    ]),
  );
  return {
    type: "FeatureCollection",
    features: [line({ kind: "outline", invalid }, [...corners, first]), ...edges],
  };
}

export interface DrawHandlers {
  onAddCorner: (corner: LngLat) => void;
  /** Clicking the first peg with 3+ corners closes the shape, like Confirm. */
  onConfirm: () => void;
  onMoveCorner: (index: number, corner: LngLat) => void;
  /** A corner drag starts / ends: its moves are one undo step (PK-60). */
  onDragStart: () => void;
  onDragEnd: () => void;
  onPickEdge: (edge: number) => void;
}

export interface DrawControl {
  set(view: DrawView): void;
  /** Re-adds the source and layers after a style switch (basemap → haze, context restore). */
  restyle(beforeId?: string): void;
  destroy(): void;
}

const SOURCE = "draw";
const LIMIT = "#c0182a"; // --limit
const INK = "#14181b"; // --ink
const PEG_CLASS = "survey-peg";

/** A corner's survey peg. Only corner 1 while drawing does anything from the keyboard (it closes
 * the plot), so only it is a tab stop, drawn larger with a gentle pulse; the rest are mouse
 * handles. */
export function peg(
  index: number,
  mode: "drawing" | "editing",
  /** Corners placed so far: with 3, closing completes the parallelogram (PK-59). */
  count = 0,
): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  const closes = mode === "drawing" && index === 0;
  el.className = closes ? `${PEG_CLASS} ${PEG_CLASS}--first` : PEG_CLASS;
  const action = count === 3 ? ", complete the parallelogram" : ", close the plot";
  el.setAttribute("aria-label", `Corner ${String(index + 1)}${closes ? action : ""}`);
  el.tabIndex = closes ? 0 : -1;
  return el;
}

export function createDrawControl(map: MapLibreMap, handlers: DrawHandlers): DrawControl {
  let view: DrawView = { mode: "idle", corners: [], invalid: false, frontageEdge: 0 };
  let markers: Marker[] = [];
  /** A peg is being dragged: it moves itself, so the pegs are not rebuilt meanwhile. */
  let dragging = false;

  const source = () => map.getSource<GeoJSONSource>(SOURCE);
  const push = () => {
    // setData returns a promise in MapLibre 6; a rejection (e.g. the worker gone mid-teardown)
    // must not surface as an unhandled rejection.
    source()
      ?.setData(drawFeatures(view))
      .catch((error: unknown) => {
        console.error("[draw] could not update the drawing", error);
      });
  };

  const syncMarkers = () => {
    // A peg removed mid-drag never fires dragend: end the drag here, or undo stays blocked.
    if (dragging) {
      dragging = false;
      handlers.onDragEnd();
    }
    for (const m of markers) m.remove();
    markers = [];
    if (view.mode === "idle") return;
    const editing = view.mode === "editing";
    view.corners.forEach((c, i) => {
      const el = peg(i, editing ? "editing" : "drawing", view.corners.length);
      const m = new Marker({ element: el, draggable: editing }).setLngLat([c[0], c[1]]).addTo(map);
      if (editing) {
        // MapLibre marks no marker as being dragged; the peg grows while it is (PK-59 AC1).
        m.on("dragstart", () => {
          dragging = true;
          el.classList.add(`${PEG_CLASS}--dragging`);
          handlers.onDragStart();
        });
        m.on("dragend", () => {
          dragging = false;
          el.classList.remove(`${PEG_CLASS}--dragging`);
          handlers.onDragEnd();
        });
        m.on("drag", () => {
          const p = m.getLngLat();
          handlers.onMoveCorner(i, [p.lng, p.lat]);
        });
      } else if (i === 0) {
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          if (view.corners.length >= 3) handlers.onConfirm();
        });
      }
      markers.push(m);
    });
  };

  const onClick = (e: MapMouseEvent) => {
    // A click on a peg is the peg's, not a new corner.
    const target = e.originalEvent.target;
    if (target instanceof Element && target.closest(`.${PEG_CLASS}`)) return;
    if (view.mode === "drawing") {
      handlers.onAddCorner([e.lngLat.lng, e.lngLat.lat]);
      return;
    }
    if (view.mode !== "editing" || !map.getLayer("draw-edge-hit")) return;
    const hit = map.queryRenderedFeatures(e.point, { layers: ["draw-edge-hit"] })[0];
    const edge: unknown = hit?.properties["edge"];
    if (typeof edge === "number") handlers.onPickEdge(edge);
  };
  const hover = (on: boolean) => () => {
    map.getCanvas().style.cursor = on ? "pointer" : view.mode === "drawing" ? "crosshair" : "";
  };
  // Named, so destroy() removes exactly these.
  const onEdgeEnter = hover(true);
  const onEdgeLeave = hover(false);
  map.on("click", onClick);
  map.on("mouseenter", "draw-edge-hit", onEdgeEnter);
  map.on("mouseleave", "draw-edge-hit", onEdgeLeave);

  return {
    set(next) {
      const cornersChanged =
        next.mode !== view.mode ||
        next.corners.length !== view.corners.length ||
        // A drag moves its own marker; otherwise new corners (undo, redo) re-place the pegs.
        (next.corners !== view.corners && !dragging);
      view = next;
      push();
      if (cornersChanged) syncMarkers();
      // Double-click would zoom instead of placing two corners.
      if (view.mode === "drawing") map.doubleClickZoom.disable();
      else map.doubleClickZoom.enable();
      map.getCanvas().style.cursor = view.mode === "drawing" ? "crosshair" : "";
    },
    restyle(beforeId) {
      if (!map.getSource(SOURCE)) {
        map.addSource(SOURCE, { type: "geojson", data: drawFeatures(view) });
      }
      const valid: FilterSpecification = [
        "all",
        ["==", ["get", "kind"], "outline"],
        ["!", ["get", "invalid"]],
      ];
      const crossing: FilterSpecification = [
        "all",
        ["==", ["get", "kind"], "outline"],
        ["get", "invalid"],
      ];
      if (!map.getLayer("draw-outline")) {
        map.addLayer(
          {
            id: "draw-outline",
            type: "line",
            source: SOURCE,
            filter: valid,
            paint: { "line-color": LIMIT, "line-width": 2 },
          },
          beforeId,
        );
      }
      if (!map.getLayer("draw-outline-invalid")) {
        // DESIGN §8: crossing edges turn the outline to a red dash.
        map.addLayer(
          {
            id: "draw-outline-invalid",
            type: "line",
            source: SOURCE,
            filter: crossing,
            paint: { "line-color": LIMIT, "line-width": 2, "line-dasharray": [2, 2] },
          },
          beforeId,
        );
      }
      const preview = (geometry: "LineString" | "Point"): FilterSpecification => [
        "all",
        ["==", ["get", "kind"], "preview"],
        ["==", ["geometry-type"], geometry],
      ];
      if (!map.getLayer("draw-preview")) {
        // PK-59: the parallelogram's 4th side, faded and dashed until Confirm makes it real.
        map.addLayer(
          {
            id: "draw-preview",
            type: "line",
            source: SOURCE,
            filter: preview("LineString"),
            paint: {
              "line-color": INK,
              "line-width": 2,
              "line-opacity": 0.45,
              "line-dasharray": [2, 2],
            },
          },
          beforeId,
        );
      }
      if (!map.getLayer("draw-preview-corner")) {
        // The previewed corner: a faded copy of a peg (12 px ink circle, 2 px white ring).
        map.addLayer(
          {
            id: "draw-preview-corner",
            type: "circle",
            source: SOURCE,
            filter: preview("Point"),
            paint: {
              "circle-radius": 6,
              "circle-color": INK,
              "circle-opacity": 0.35,
              "circle-stroke-width": 2,
              "circle-stroke-color": "#fff",
              "circle-stroke-opacity": 0.6,
            },
          },
          beforeId,
        );
      }
      if (!map.getLayer("draw-frontage")) {
        // DESIGN §10: the road edge is a 4 px ink dash along that edge.
        map.addLayer(
          {
            id: "draw-frontage",
            type: "line",
            source: SOURCE,
            filter: ["all", ["==", ["get", "kind"], "edge"], ["get", "frontage"]],
            paint: { "line-color": INK, "line-width": 4, "line-dasharray": [2, 1] },
          },
          beforeId,
        );
      }
      if (!map.getLayer("draw-edge-hit")) {
        // Wide and transparent: an easy target for picking the road edge.
        map.addLayer(
          {
            id: "draw-edge-hit",
            type: "line",
            source: SOURCE,
            filter: ["==", ["get", "kind"], "edge"],
            paint: { "line-color": "#000", "line-opacity": 0, "line-width": 16 },
          },
          beforeId,
        );
      }
    },
    destroy() {
      map.off("click", onClick);
      map.off("mouseenter", "draw-edge-hit", onEdgeEnter);
      map.off("mouseleave", "draw-edge-hit", onEdgeLeave);
      for (const m of markers) m.remove();
      markers = [];
    },
  };
}
