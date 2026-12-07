// Plot drawing on the map (Story 6, T067; built in-house on MapLibre, user decision 2026-12-06,
// instead of Terra Draw: AC4 needs a crossing outline kept and drawn red, AC5 needs our own
// Confirm). Clicks add corners while drawing; in editing the corners are survey-peg markers
// (PK-59: 12 px ink circles with a white ring) that drag, and clicking an edge makes it the road
// edge. With exactly 3 corners a faded dashed 4th corner previews the parallelogram (PK-59).
// PK-51: in editing each edge has a mid-edge handle that adds a corner (drag or click), a moved
// corner snaps onto another within 8 px (and merges with it on release), a corner can be removed
// (Delete, Backspace or right-click), and arrow keys move the focused corner.
import {
  Marker,
  type FilterSpecification,
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapMouseEvent,
} from "maplibre-gl";
import { MAX_CORNERS, type LngLat } from "../domain/index.ts";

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
  /** PK-51: a new corner on edge `edge`; it becomes corner `edge + 1`. */
  onInsertCorner: (edge: number, corner: LngLat) => void;
  onRemoveCorner: (index: number) => void;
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

/** A corner's survey peg. While drawing only corner 1 does anything from the keyboard (it closes
 * the plot), so only it is a tab stop, drawn larger with a gentle pulse. While editing every peg
 * is a tab stop: arrow keys move it, Delete removes it (PK-51). */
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
  if (mode === "editing") {
    // PK-51 AC5: every corner is a tab stop while editing. The how-to is its description (and
    // hover tip); three corners are the minimum, so then none can be removed.
    el.tabIndex = 0;
    el.title = `Drag or use arrow keys to move${count > 3 ? "; right-click or Delete removes" : ""}`;
  }
  return el;
}

/** PK-51: the handle in the middle of edge `edge` (from corner `edge` to the next); dragging or
 * clicking it adds a corner there. A peg class, so its clicks are not map clicks. */
export function midHandle(edge: number, count: number): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `${PEG_CLASS} ${PEG_CLASS}--mid`;
  const from = String(edge + 1);
  const to = String(((edge + 1) % count) + 1);
  el.setAttribute("aria-label", `Add a corner between corners ${from} and ${to}`);
  el.tabIndex = 0;
  return el;
}

/** The middle of each edge, the closing edge (last corner to first) included. */
export function midpoints(corners: readonly LngLat[]): LngLat[] {
  return corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length] as LngLat;
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  });
}

/** How close, in screen pixels, a moved corner must come to another to snap onto it (AC2). */
export const SNAP_PX = 8;
type Px = readonly [number, number];

/** The nearest candidate within `radius` px of `point` (never `skip`), or null. */
export function snapIndex(
  point: Px,
  candidates: readonly Px[],
  skip = -1,
  radius = SNAP_PX,
): number | null {
  let best: number | null = null;
  let bestD = radius;
  candidates.forEach((c, i) => {
    const d = Math.hypot(c[0] - point[0], c[1] - point[1]);
    if (i !== skip && d <= bestD) [best, bestD] = [i, d];
  });
  return best;
}

/** A handle on an edge shorter than this on screen hides: it would sit on the edge's two pegs. */
const MIN_HANDLE_EDGE_PX = 48;

/** Arrow keys nudge a focused corner this many screen pixels (Shift: NUDGE_FAR_PX). */
const NUDGE_PX = 2;
const NUDGE_FAR_PX = 10;
const ARROWS: Record<string, Px> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** One corner move in progress (a mouse drag, or held arrow keys): all of it is one undo step. */
interface Gesture {
  marker: Marker;
  /** The corner it moves; −1 for a mid-edge handle until its corner is inserted. */
  corner: number;
  /** The corners when it began: what it can snap onto. */
  others: readonly LngLat[];
  /** `others` index of the moved corner itself (never a snap target); −1 for a handle. */
  skip: number;
  /** The `others` index it sits snapped onto, or null: on release the two merge. */
  target: number | null;
  /** Held arrow keys: a merge on release moves the focus to the corner merged into. */
  keyboard: boolean;
}

export function createDrawControl(map: MapLibreMap, handlers: DrawHandlers): DrawControl {
  let view: DrawView = { mode: "idle", corners: [], invalid: false, frontageEdge: 0 };
  /** The corner pegs, and in editing the mid-edge handles (PK-51), in corner / edge order. */
  let pegs: Marker[] = [];
  let mids: { m: Marker; el: HTMLButtonElement }[] = [];
  let gesture: Gesture | null = null;
  /** The corner count changed mid-gesture: the markers are rebuilt when it ends. */
  let rebuildLater = false;
  /** The corner to focus once the markers are rebuilt (after a keyboard insert or removal). */
  let focusAfter: number | null = null;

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
  const px = (p: LngLat): Px => {
    const q = map.project([p[0], p[1]]);
    return [q.x, q.y];
  };

  const live = (m: Marker) => pegs.includes(m) || mids.some((h) => h.m === m);
  /** Starts a gesture on `marker`; false when ending one left open rebuilt the markers (the
   * marker is gone, its corner index stale). */
  const begin = (marker: Marker, corner: number, keyboard = false): boolean => {
    // A drag left open (released over a map control, so MapLibre sent no dragend) ends first.
    end();
    if (!live(marker)) return false;
    gesture = { marker, corner, others: view.corners, skip: corner, target: null, keyboard };
    handlers.onDragStart();
    return true;
  };
  /** Moves the gesture's corner to `p`, or onto a corner within SNAP_PX of it, and returns where
   * it went. A handle's first move inserts its corner on `edge`. */
  const moveTo = (g: Gesture, p: LngLat, edge = -1): LngLat => {
    const hit = snapIndex(px(p), g.others.map(px), g.skip);
    const at = hit === null ? p : (g.others[hit] as LngLat);
    g.target = hit;
    g.marker.setLngLat([at[0], at[1]]);
    if (g.corner < 0) {
      g.corner = edge + 1;
      handlers.onInsertCorner(edge, at);
    } else handlers.onMoveCorner(g.corner, at);
    return at;
  };
  /** Ends the gesture, if any; true when it merged two corners (a corner was removed). */
  const end = (): boolean => {
    const g = gesture;
    if (!g) return false;
    gesture = null;
    // Released onto another corner: the two merge into one, never below 3 corners (AC2, AC3).
    const count = g.others.length + (g.skip < 0 ? 1 : 0);
    const merge = g.target !== null && g.corner >= 0 && count > 3;
    if (merge) {
      // The target's index once the moved corner is gone (a handle's corner was inserted after
      // `others` was taken, and is the one removed, so the target keeps its index).
      const t = g.target as number;
      if (g.keyboard) focusAfter = g.skip >= 0 && t > g.corner ? t - 1 : t;
      handlers.onRemoveCorner(g.corner);
    }
    handlers.onDragEnd();
    if (rebuildLater) syncMarkers();
    return merge;
  };
  const remove = (index: number) => {
    if (view.mode !== "editing" || view.corners.length <= 3) return;
    // A held arrow key that merged on the way out already removed a corner: indices shifted.
    if (end()) return;
    focusAfter = Math.max(0, index - 1);
    handlers.onRemoveCorner(index);
  };

  /** Moves every marker to the current corners, except the one a gesture is moving. Not while
   * the corner count and the markers disagree (a handle drag's inserted corner, rebuilt later). */
  const place = () => {
    if (rebuildLater || pegs.length !== view.corners.length) return;
    const at = (m: Marker | undefined, p: LngLat) => {
      if (m && m !== gesture?.marker) m.setLngLat([p[0], p[1]]);
    };
    view.corners.forEach((c, i) => {
      at(pegs[i], c);
    });
    midpoints(view.corners).forEach((c, e) => {
      at(mids[e]?.m, c);
    });
    fitHandles();
  };
  /** Hides the handles of edges too short on screen; run as the map moves (a zoom). */
  const fitHandles = () => {
    if (mids.length !== view.corners.length) return;
    const screen = view.corners.map(px);
    mids.forEach(({ m, el }, e) => {
      const a = screen[e] as Px;
      const b = screen[(e + 1) % screen.length] as Px;
      const short = Math.hypot(b[0] - a[0], b[1] - a[1]) < MIN_HANDLE_EDGE_PX;
      el.classList.toggle(`${PEG_CLASS}--hidden`, short && m !== gesture?.marker);
    });
  };

  const editingPeg = (el: HTMLButtonElement, m: Marker, i: number) => {
    /** Arrow keys move this unsnapped spot (the corner shows snapped when near another), so a held
     * key passes through a corner and a few presses move a snapped corner back out. Valid while
     * the peg still sits where the last nudge put it. */
    let free: { at: LngLat; shown: LngLat } | null = null;
    // MapLibre marks no marker as being dragged; the peg grows while it is (PK-59 AC1).
    m.on("dragstart", () => {
      if (begin(m, i)) el.classList.add(`${PEG_CLASS}--dragging`);
    });
    m.on("dragend", () => {
      el.classList.remove(`${PEG_CLASS}--dragging`);
      if (gesture?.marker === m) end();
    });
    m.on("drag", () => {
      const p = m.getLngLat();
      if (gesture?.marker === m) moveTo(gesture, [p.lng, p.lat]);
    });
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      remove(i);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove(i);
        return;
      }
      const dir = ARROWS[e.key];
      if (!dir) return;
      // The map pans on arrow keys; here they move the corner.
      e.preventDefault();
      e.stopPropagation();
      if (gesture?.marker !== m && !begin(m, i, true)) return;
      const step = e.shiftKey ? NUDGE_FAR_PX : NUDGE_PX;
      const p = m.getLngLat();
      const here: LngLat = [p.lng, p.lat];
      const from = free && free.shown[0] === here[0] && free.shown[1] === here[1] ? free.at : here;
      const [x, y] = px(from);
      const q = map.unproject([x + dir[0] * step, y + dir[1] * step]);
      const to: LngLat = [q.lng, q.lat];
      if (gesture) free = { at: to, shown: moveTo(gesture, to) };
    });
    el.addEventListener("keyup", (e) => {
      if (ARROWS[e.key] && gesture?.marker === m) end();
    });
    el.addEventListener("blur", () => {
      if (gesture?.marker === m) end();
    });
  };

  const midMarker = (edge: number, at: LngLat) => {
    const el = midHandle(edge, view.corners.length);
    const m = new Marker({ element: el, draggable: true }).setLngLat([at[0], at[1]]).addTo(map);
    /** A drag just ended: the click it ends with adds no second corner. */
    let dragged = false;
    m.on("dragstart", () => {
      dragged = true;
      if (begin(m, -1)) el.classList.add(`${PEG_CLASS}--dragging`);
    });
    m.on("drag", () => {
      const p = m.getLngLat();
      if (gesture?.marker === m) moveTo(gesture, [p.lng, p.lat], edge);
    });
    m.on("dragend", () => {
      el.classList.remove(`${PEG_CLASS}--dragging`);
      if (gesture?.marker === m) end();
      // The click (if any) comes right after this mouseup, before the timer.
      setTimeout(() => {
        dragged = false;
      }, 0);
    });
    // A click, or Enter / Space on the focused handle: a corner right at the middle (AC5).
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      if (dragged) return;
      // Ending a drag left open may merge corners or rebuild the handles: this one is then stale.
      if (end() || !live(m)) return;
      // Where the handle is now: place() moves it when its corners move.
      const p = m.getLngLat();
      focusAfter = edge + 1;
      handlers.onInsertCorner(edge, [p.lng, p.lat]);
    });
    return { m, el };
  };

  const syncMarkers = () => {
    rebuildLater = false;
    // A peg removed mid-drag never fires dragend: end the drag here, or undo stays blocked.
    if (gesture) {
      gesture = null;
      handlers.onDragEnd();
    }
    for (const m of [...pegs, ...mids.map((h) => h.m)]) m.remove();
    pegs = [];
    mids = [];
    const focus = focusAfter;
    focusAfter = null;
    if (view.mode === "idle") return;
    const editing = view.mode === "editing";
    // Handles first, so a corner's peg sits on top where the two overlap.
    if (editing && view.corners.length < MAX_CORNERS) {
      mids = midpoints(view.corners).map((c, e) => midMarker(e, c));
      fitHandles();
    }
    view.corners.forEach((c, i) => {
      const el = peg(i, editing ? "editing" : "drawing", view.corners.length);
      const m = new Marker({ element: el, draggable: editing }).setLngLat([c[0], c[1]]).addTo(map);
      if (editing) editingPeg(el, m, i);
      else if (i === 0) {
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          if (view.corners.length >= 3) handlers.onConfirm();
        });
      }
      pegs.push(m);
      if (editing && i === focus) el.focus();
    });
  };

  const onClick = (e: MapMouseEvent) => {
    // A click on a peg is the peg's, not a new corner.
    const target = e.originalEvent.target;
    if (target instanceof Element && target.closest(`.${PEG_CLASS}`)) return;
    if (view.mode === "drawing") {
      // Within SNAP_PX of a corner the click snaps onto it: corner 1 closes the plot (as its peg
      // does), another corner adds nothing (AC2).
      const hit = snapIndex([e.point.x, e.point.y], view.corners.map(px));
      if (hit === null) handlers.onAddCorner([e.lngLat.lng, e.lngLat.lat]);
      else if (hit === 0 && view.corners.length >= 3) handlers.onConfirm();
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
  // T084: keyboard path for placing corners while drawing (pan with arrows, Enter / Space drops a
  // corner at the map centre; within SNAP_PX of corner 1 with 3+ corners closes the plot).
  const canvas = map.getCanvas();
  const baseCanvasLabel =
    typeof canvas.getAttribute === "function" ? canvas.getAttribute("aria-label") : null;
  const onCanvasKeyDown = (e: KeyboardEvent) => {
    if (view.mode !== "drawing" || (e.key !== "Enter" && e.key !== " ")) return;
    const target = e.target;
    if (target instanceof Element && target.closest(`.${PEG_CLASS}`)) return;
    e.preventDefault();
    const c = map.getCenter();
    const pt: LngLat = [c.lng, c.lat];
    const hit = snapIndex(px(pt), view.corners.map(px));
    if (hit === null) handlers.onAddCorner(pt);
    else if (hit === 0 && view.corners.length >= 3) handlers.onConfirm();
  };
  if (typeof canvas.addEventListener === "function") {
    canvas.addEventListener("keydown", onCanvasKeyDown);
  }
  map.on("click", onClick);
  map.on("move", fitHandles);
  map.on("mouseenter", "draw-edge-hit", onEdgeEnter);
  map.on("mouseleave", "draw-edge-hit", onEdgeLeave);

  return {
    set(next) {
      const modeChanged = next.mode !== view.mode;
      const countChanged = next.corners.length !== view.corners.length;
      const moved = next.corners !== view.corners;
      view = next;
      push();
      if (modeChanged) syncMarkers();
      // A handle dragged out inserts a corner mid-drag: rebuilding would drop the handle.
      else if (countChanged && gesture) rebuildLater = true;
      else if (countChanged) syncMarkers();
      // Moved corners (an undo, a redo, a drag's neighbours' handles) re-place the markers, so
      // a focused peg keeps its focus.
      else if (moved) place();
      // Double-click would zoom instead of placing two corners.
      if (view.mode === "drawing") map.doubleClickZoom.disable();
      else map.doubleClickZoom.enable();
      map.getCanvas().style.cursor = view.mode === "drawing" ? "crosshair" : "";
      if (typeof canvas.setAttribute === "function") {
        if (view.mode === "drawing") {
          canvas.setAttribute(
            "aria-label",
            "Map: pan with arrow keys and press Enter to place a corner",
          );
        } else if (baseCanvasLabel !== null) {
          canvas.setAttribute("aria-label", baseCanvasLabel);
        } else {
          canvas.removeAttribute("aria-label");
        }
      }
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
      if (typeof canvas.removeEventListener === "function") {
        canvas.removeEventListener("keydown", onCanvasKeyDown);
      }
      map.off("click", onClick);
      map.off("move", fitHandles);
      // A drag cut short by the teardown would leave undo blocked.
      if (gesture) {
        gesture = null;
        handlers.onDragEnd();
      }
      map.off("mouseenter", "draw-edge-hit", onEdgeEnter);
      map.off("mouseleave", "draw-edge-hit", onEdgeLeave);
      for (const m of [...pegs, ...mids.map((h) => h.m)]) m.remove();
      pegs = [];
      mids = [];
    },
  };
}
