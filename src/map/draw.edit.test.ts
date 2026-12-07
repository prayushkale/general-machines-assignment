// PK-51: editing extras on the map: a corner dragged or clicked out of an edge's middle, snapping
// onto a corner within 8 px, removing a corner, and the keyboard path for each.
import type { Map as MapLibreMap } from "maplibre-gl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAX_CORNERS, type LngLat } from "../domain/index.ts";

type Listener = () => void;
const made: FakeMarker[] = [];
class FakeMarker {
  removed = false;
  lngLat: [number, number] = [0, 0];
  readonly element: HTMLElement;
  private listeners = new Map<string, Listener>();
  constructor(opts: { element: HTMLElement }) {
    this.element = opts.element;
    made.push(this);
  }
  setLngLat(p: [number, number]) {
    this.lngLat = p;
    return this;
  }
  getLngLat() {
    return { lng: this.lngLat[0], lat: this.lngLat[1] };
  }
  addTo() {
    document.body.append(this.element);
    return this;
  }
  remove() {
    this.removed = true;
    this.element.remove();
  }
  on(event: string, fn: Listener) {
    this.listeners.set(event, fn);
    return this;
  }
  fire(event: string) {
    this.listeners.get(event)?.();
  }
}
vi.mock("maplibre-gl", () => ({ Marker: FakeMarker }));

const { createDrawControl } = await import("./draw.ts");

afterEach(() => {
  document.body.replaceChildren();
  SCALE = 1e5;
});

/** 1 px = 1e-5° on this fake map, so the 0.001° square is 100 px a side (a zoom changes it). */
let SCALE = 1e5;
const C: LngLat[] = [
  [100.54, 13.74],
  [100.541, 13.74],
  [100.541, 13.741],
  [100.54, 13.741],
];

type Handler = (e: unknown) => void;
function setup(corners: readonly LngLat[] = C, mode: "editing" | "drawing" = "editing") {
  made.length = 0;
  const mapListeners = new Map<string, Handler>();
  const map = {
    on: vi.fn((event: string, ...rest: unknown[]) => {
      if (rest.length === 1) mapListeners.set(event, rest[0] as Handler);
    }),
    off: vi.fn(),
    getSource: () => ({ setData: () => Promise.resolve() }),
    getCanvas: () => ({ style: {} }),
    doubleClickZoom: { enable: vi.fn(), disable: vi.fn() },
    project: (p: [number, number]) => ({ x: p[0] * SCALE, y: -p[1] * SCALE }),
    unproject: (p: [number, number]) => ({ lng: p[0] / SCALE, lat: -p[1] / SCALE }),
  } as unknown as MapLibreMap;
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
  const control = createDrawControl(map, handlers);
  const view = { mode, invalid: false, frontageEdge: 0 };
  control.set({ ...view, corners });
  const click = (p: LngLat) => {
    const [x, y] = [p[0] * SCALE, -p[1] * SCALE];
    mapListeners.get("click")?.({
      originalEvent: { target: null },
      lngLat: { lng: p[0], lat: p[1] },
      point: { x, y },
    });
  };
  const fire = (event: string) => {
    mapListeners.get(event)?.({});
  };
  return { control, handlers, view, click, fire };
}

const live = () => made.filter((m) => !m.removed);
const pegs = () => live().filter((m) => !m.element.classList.contains("survey-peg--mid"));
const mids = () => live().filter((m) => m.element.classList.contains("survey-peg--mid"));
/** Puts a marker at a point, as MapLibre does while it is dragged. */
const dragTo = (m: FakeMarker, p: LngLat) => {
  m.setLngLat([p[0], p[1]]);
  m.fire("drag");
};
const key = (el: HTMLElement, type: "keydown" | "keyup", k: string, shiftKey = false) => {
  const e = new KeyboardEvent(type, { key: k, shiftKey, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};

describe("mid-edge handles (AC1)", () => {
  it("editing shows one handle per edge, at its middle", () => {
    setup();
    expect(pegs()).toHaveLength(4);
    expect(mids()).toHaveLength(4);
    expect(mids()[1]?.lngLat[0]).toBeCloseTo(100.541, 9);
    expect(mids()[1]?.lngLat[1]).toBeCloseTo(13.7405, 9);
  });

  it("a handle on an edge under 48 px on screen hides (it would cover the pegs) until zoomed in", () => {
    SCALE = 0.4e5; // the square is 40 px a side
    const { fire } = setup();
    const hidden = () => mids().filter((m) => m.element.classList.contains("survey-peg--hidden"));
    expect(hidden()).toHaveLength(4);
    SCALE = 1e5;
    fire("move");
    expect(hidden()).toHaveLength(0);
  });

  it(`no handles at ${String(MAX_CORNERS)} corners, or while drawing`, () => {
    const many = Array.from({ length: MAX_CORNERS }, (_, i): LngLat => [
      100.54 + Math.cos(i / 16) / 1e3,
      13.74 + Math.sin(i / 16) / 1e3,
    ]);
    setup(many);
    expect(mids()).toHaveLength(0);
    setup(C, "drawing");
    expect(mids()).toHaveLength(0);
  });

  it("dragging a handle inserts a corner there, then moves it, as one drag", () => {
    const { handlers } = setup();
    const h = mids()[0] as FakeMarker;
    h.fire("dragstart");
    dragTo(h, [100.5405, 13.7397]);
    dragTo(h, [100.5405, 13.7395]);
    h.fire("dragend");
    expect(handlers.onInsertCorner).toHaveBeenCalledExactlyOnceWith(0, [100.5405, 13.7397]);
    expect(handlers.onMoveCorner).toHaveBeenCalledExactlyOnceWith(1, [100.5405, 13.7395]);
    const order = [
      handlers.onDragStart.mock.invocationCallOrder[0],
      handlers.onInsertCorner.mock.invocationCallOrder[0],
      handlers.onMoveCorner.mock.invocationCallOrder[0],
      handlers.onDragEnd.mock.invocationCallOrder[0],
    ] as number[];
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("the handles are not rebuilt mid-drag when the inserted corner arrives", () => {
    const { control, view } = setup();
    const before = live();
    const h = mids()[0] as FakeMarker;
    h.fire("dragstart");
    dragTo(h, [100.5405, 13.7397]);
    control.set({ ...view, corners: [C[0], [100.5405, 13.7397], ...C.slice(1)] as LngLat[] });
    expect(live()).toEqual(before);
    h.fire("dragend");
    expect(pegs()).toHaveLength(5);
    expect(mids()).toHaveLength(5);
  });

  it("clicking a handle (or Enter on it) inserts a corner at the middle, focused after", () => {
    const { control, handlers, view } = setup();
    const h = mids()[2] as FakeMarker;
    h.element.click();
    expect(handlers.onInsertCorner).toHaveBeenCalledExactlyOnceWith(2, [
      expect.closeTo(100.5405, 9),
      expect.closeTo(13.741, 9),
    ]);
    const added: LngLat = [100.5405, 13.741];
    control.set({ ...view, corners: [...C.slice(0, 3), added, C[3]] as LngLat[] });
    expect(document.activeElement).toBe(pegs()[3]?.element);
  });

  it("the click that ends a handle drag inserts nothing more", () => {
    const { handlers } = setup();
    const h = mids()[0] as FakeMarker;
    h.fire("dragstart");
    dragTo(h, [100.5405, 13.7397]);
    h.fire("dragend");
    h.element.click();
    expect(handlers.onInsertCorner).toHaveBeenCalledTimes(1);
  });
});

describe("snapping within 8 px (AC2)", () => {
  it("a dragged corner near another corner lands exactly on it, and merges on release", () => {
    const { handlers } = setup();
    const p = pegs()[2] as FakeMarker;
    p.fire("dragstart");
    dragTo(p, [100.54103, 13.74004]); // 3 px right, 4 px up of corner 2 (index 1)
    expect(handlers.onMoveCorner).toHaveBeenLastCalledWith(2, C[1]);
    expect(p.lngLat).toEqual(C[1]);
    p.fire("dragend");
    expect(handlers.onRemoveCorner).toHaveBeenCalledExactlyOnceWith(2);
    expect(handlers.onRemoveCorner.mock.invocationCallOrder[0]).toBeLessThan(
      handlers.onDragEnd.mock.invocationCallOrder[0] as number,
    );
  });

  it("further than 8 px it does not snap", () => {
    const { handlers } = setup();
    const p = pegs()[2] as FakeMarker;
    p.fire("dragstart");
    dragTo(p, [100.54109, 13.7401]);
    expect(handlers.onMoveCorner).toHaveBeenLastCalledWith(2, [100.54109, 13.7401]);
    p.fire("dragend");
    expect(handlers.onRemoveCorner).not.toHaveBeenCalled();
  });

  it("moving off a corner again unsnaps; with 3 corners a snap never merges", () => {
    const { handlers } = setup(C.slice(0, 3));
    const p = pegs()[2] as FakeMarker;
    p.fire("dragstart");
    dragTo(p, [100.54103, 13.74004]);
    expect(handlers.onMoveCorner).toHaveBeenLastCalledWith(2, C[1]);
    p.fire("dragend");
    expect(handlers.onRemoveCorner).not.toHaveBeenCalled();
  });

  it("a handle dragged near a corner snaps onto it too", () => {
    const { handlers } = setup();
    const h = mids()[0] as FakeMarker;
    h.fire("dragstart");
    dragTo(h, [100.54001, 13.74002]);
    expect(handlers.onInsertCorner).toHaveBeenCalledExactlyOnceWith(0, C[0]);
  });

  it("while drawing, a click within 8 px of corner 1 closes the plot; near another, nothing", () => {
    const { handlers, click } = setup(C.slice(0, 3), "drawing");
    click([100.54005, 13.74003]);
    expect(handlers.onConfirm).toHaveBeenCalledTimes(1);
    click([100.54105, 13.74103]);
    expect(handlers.onAddCorner).not.toHaveBeenCalled();
    click([100.5405, 13.7405]);
    expect(handlers.onAddCorner).toHaveBeenCalledExactlyOnceWith([100.5405, 13.7405]);
  });

  it("while drawing with 2 corners, a click near corner 1 adds nothing", () => {
    const { handlers, click } = setup(C.slice(0, 2), "drawing");
    click([100.54005, 13.74003]);
    expect(handlers.onConfirm).not.toHaveBeenCalled();
    expect(handlers.onAddCorner).not.toHaveBeenCalled();
  });
});

describe("removing a corner (AC3)", () => {
  it("Delete or Backspace on a focused peg removes it, and focus moves to the corner before", () => {
    const { control, handlers, view } = setup();
    key((pegs()[0] as FakeMarker).element, "keydown", "Backspace");
    expect(handlers.onRemoveCorner).toHaveBeenLastCalledWith(0);
    const el = (pegs()[2] as FakeMarker).element;
    el.focus();
    expect(key(el, "keydown", "Delete").defaultPrevented).toBe(true);
    expect(handlers.onRemoveCorner).toHaveBeenLastCalledWith(2);
    control.set({ ...view, corners: [C[0], C[1], C[3]] as LngLat[] });
    expect(document.activeElement).toBe(pegs()[1]?.element);
  });

  it("right-click removes a corner, without the browser menu", () => {
    const { handlers } = setup();
    const e = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    (pegs()[1] as FakeMarker).element.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(handlers.onRemoveCorner).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("never below 3 corners", () => {
    const { handlers } = setup(C.slice(0, 3));
    key((pegs()[0] as FakeMarker).element, "keydown", "Delete");
    (pegs()[1] as FakeMarker).element.dispatchEvent(
      new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    );
    expect(handlers.onRemoveCorner).not.toHaveBeenCalled();
  });
});

describe("moving a corner from the keyboard (AC5)", () => {
  it("arrow keys nudge the focused peg 2 px (Shift: 10 px); a held key is one drag", () => {
    const { handlers } = setup();
    const p = pegs()[2] as FakeMarker;
    const right = key(p.element, "keydown", "ArrowRight");
    expect(right.defaultPrevented).toBe(true);
    key(p.element, "keydown", "ArrowRight");
    key(p.element, "keydown", "ArrowUp", true);
    key(p.element, "keyup", "ArrowUp");
    expect(handlers.onDragStart).toHaveBeenCalledTimes(1);
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
    expect(handlers.onMoveCorner).toHaveBeenCalledTimes(3);
    const [index, last] = handlers.onMoveCorner.mock.calls[2] as [number, LngLat];
    expect(index).toBe(2);
    expect(last[0]).toBeCloseTo(100.54104, 9);
    expect(last[1]).toBeCloseTo(13.7411, 9);
    expect(p.lngLat).toEqual(last);
  });

  it("arrow keys do not reach the map (it would pan)", () => {
    setup();
    const onMap = vi.fn();
    document.body.addEventListener("keydown", onMap);
    key((pegs()[0] as FakeMarker).element, "keydown", "ArrowLeft");
    document.body.removeEventListener("keydown", onMap);
    expect(onMap).not.toHaveBeenCalled();
  });

  it("a nudge on another peg while a drag is still open ends that drag and moves its own corner", () => {
    const { handlers } = setup();
    // A mouse drag left hanging (released over a map control: MapLibre sends no dragend).
    (pegs()[1] as FakeMarker).fire("dragstart");
    key((pegs()[3] as FakeMarker).element, "keydown", "ArrowRight");
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
    expect(handlers.onDragStart).toHaveBeenCalledTimes(2);
    expect(handlers.onMoveCorner).toHaveBeenCalledExactlyOnceWith(3, [
      expect.closeTo(100.54002, 9),
      expect.closeTo(13.741, 9),
    ]);
  });

  it("a nudge ends when the peg loses focus", () => {
    const { handlers } = setup();
    const el = (pegs()[2] as FakeMarker).element;
    el.focus();
    key(el, "keydown", "ArrowLeft");
    el.blur();
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
  });

  it("nudged onto a corner, it snaps there and merges when the key is released", () => {
    const { handlers } = setup();
    const p = pegs()[2] as FakeMarker;
    p.setLngLat([100.54103, 13.74006]);
    key(p.element, "keydown", "ArrowDown");
    expect(handlers.onMoveCorner).toHaveBeenLastCalledWith(2, C[1]);
    key(p.element, "keyup", "ArrowDown");
    expect(handlers.onRemoveCorner).toHaveBeenCalledExactlyOnceWith(2);
  });
});

describe("Stage 9 review fixes", () => {
  it("a handle click after a corner moved inserts at the handle's current middle", () => {
    const { control, handlers, view } = setup();
    const moved: LngLat[] = C.map((c, i) => (i === 1 ? [c[0] + 2e-4, c[1]] : c));
    control.set({ ...view, corners: moved });
    (mids()[0] as FakeMarker).element.click();
    expect(handlers.onInsertCorner).toHaveBeenCalledExactlyOnceWith(0, [
      expect.closeTo(100.5406, 9),
      expect.closeTo(13.74, 9),
    ]);
  });

  it("the pegs stay put while a handle drag's inserted corner moves", () => {
    const { control, view } = setup();
    const h = mids()[0] as FakeMarker;
    h.fire("dragstart");
    dragTo(h, [100.5405, 13.7397]);
    control.set({ ...view, corners: [C[0], [100.5405, 13.7397], ...C.slice(1)] as LngLat[] });
    dragTo(h, [100.5405, 13.7395]);
    control.set({ ...view, corners: [C[0], [100.5405, 13.7395], ...C.slice(1)] as LngLat[] });
    expect(pegs().map((m) => m.lngLat)).toEqual(C);
  });

  it("a new drag first ends one left open; the old marker's drags then move nothing", () => {
    const { handlers } = setup();
    const left = pegs()[1] as FakeMarker;
    left.fire("dragstart");
    const next = pegs()[3] as FakeMarker;
    next.fire("dragstart");
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
    expect(handlers.onDragStart).toHaveBeenCalledTimes(2);
    dragTo(left, [100.5412, 13.7398]);
    expect(handlers.onMoveCorner).not.toHaveBeenCalled();
    dragTo(next, [100.5398, 13.7412]);
    expect(handlers.onMoveCorner).toHaveBeenCalledExactlyOnceWith(3, [100.5398, 13.7412]);
  });

  it("a new drag after a handle drag left open (pegs rebuilt) starts nothing on the stale peg", () => {
    const { control, handlers, view } = setup();
    const h = mids()[0] as FakeMarker;
    h.fire("dragstart");
    dragTo(h, [100.5405, 13.7397]);
    control.set({ ...view, corners: [C[0], [100.5405, 13.7397], ...C.slice(1)] as LngLat[] });
    const stale = pegs()[2] as FakeMarker;
    stale.fire("dragstart");
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
    expect(handlers.onDragStart).toHaveBeenCalledTimes(1);
    dragTo(stale, [100.5412, 13.7412]);
    expect(handlers.onMoveCorner).not.toHaveBeenCalled();
    expect(pegs()).toHaveLength(5);
  });

  it("a keyboard merge focuses the corner it merged into", () => {
    const { control, handlers, view } = setup();
    const p = pegs()[2] as FakeMarker;
    p.setLngLat([100.54103, 13.74006]);
    p.element.focus();
    key(p.element, "keydown", "ArrowDown");
    key(p.element, "keyup", "ArrowDown");
    expect(handlers.onRemoveCorner).toHaveBeenCalledExactlyOnceWith(2);
    control.set({ ...view, corners: [C[0], C[1], C[3]] as LngLat[] });
    expect(document.activeElement).toBe(pegs()[1]?.element);
  });

  it("a snapped corner nudges back out with plain arrow keys", () => {
    const { handlers } = setup(C.slice(0, 3));
    const p = pegs()[2] as FakeMarker;
    p.setLngLat([100.54103, 13.74006]);
    key(p.element, "keydown", "ArrowDown");
    key(p.element, "keyup", "ArrowDown");
    expect(handlers.onMoveCorner).toHaveBeenLastCalledWith(2, C[1]);
    // 6.7 px from corner 2 (still snapped), then 8.5 px (free).
    key(p.element, "keydown", "ArrowUp");
    key(p.element, "keyup", "ArrowUp");
    expect(handlers.onMoveCorner).toHaveBeenLastCalledWith(2, C[1]);
    key(p.element, "keydown", "ArrowUp");
    const [, last] = handlers.onMoveCorner.mock.lastCall as [number, LngLat];
    expect(last).not.toEqual(C[1]);
  });

  it("Delete during a snapped nudge removes one corner, not two", () => {
    const { handlers } = setup();
    const p = pegs()[2] as FakeMarker;
    p.setLngLat([100.54103, 13.74006]);
    key(p.element, "keydown", "ArrowDown");
    key(p.element, "keydown", "Delete");
    expect(handlers.onRemoveCorner).toHaveBeenCalledExactlyOnceWith(2);
  });

  it("destroy mid-drag ends the drag, so undo is not left blocked", () => {
    const { control, handlers } = setup();
    (pegs()[1] as FakeMarker).fire("dragstart");
    control.destroy();
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
  });
});

describe("re-placing markers", () => {
  it("moved corners (undo, a nudge) re-place the markers without rebuilding them", () => {
    const { control, view } = setup();
    const before = live();
    const moved: LngLat[] = C.map((c, i) => (i === 1 ? [c[0] + 1e-4, c[1]] : c));
    control.set({ ...view, corners: moved });
    expect(live()).toEqual(before);
    expect(pegs()[1]?.lngLat).toEqual(moved[1]);
    expect(mids()[0]?.lngLat[0]).toBeCloseTo(100.54055, 9);
  });
});

describe("keyboard corner placement while drawing (T084)", () => {
  it("Enter or Space on the map canvas places a corner at the map centre and closes on corner 1", () => {
    const canvas = document.createElement("canvas");
    document.body.append(canvas);
    let center: LngLat = [100.542, 13.742];
    const map = {
      on: vi.fn(),
      off: vi.fn(),
      getSource: () => ({ setData: () => Promise.resolve() }),
      getCanvas: () => canvas,
      getCenter: () => ({ lng: center[0], lat: center[1] }),
      doubleClickZoom: { enable: vi.fn(), disable: vi.fn() },
      project: (p: [number, number]) => ({ x: p[0] * SCALE, y: -p[1] * SCALE }),
      unproject: (p: [number, number]) => ({ lng: p[0] / SCALE, lat: -p[1] / SCALE }),
    } as unknown as MapLibreMap;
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
    const control = createDrawControl(map, handlers);
    control.set({ mode: "drawing", corners: [], invalid: false, frontageEdge: 0 });
    expect(canvas.getAttribute("aria-label")).toMatch(/Enter/i);

    key(canvas, "keydown", "Enter");
    expect(handlers.onAddCorner).toHaveBeenCalledWith([100.542, 13.742]);

    center = [100.543, 13.742];
    key(canvas, "keydown", " ");
    expect(handlers.onAddCorner).toHaveBeenLastCalledWith([100.543, 13.742]);

    // With 3+ corners, pressing Enter near corner 1 closes the plot.
    control.set({ mode: "drawing", corners: C.slice(0, 3), invalid: false, frontageEdge: 0 });
    const [first] = C;
    if (!first) throw new Error("expected corner");
    center = [first[0], first[1]];
    key(canvas, "keydown", "Enter");
    expect(handlers.onConfirm).toHaveBeenCalledTimes(1);

    // Outside drawing mode, Enter does nothing.
    control.set({ mode: "editing", corners: C, invalid: false, frontageEdge: 0 });
    handlers.onAddCorner.mockClear();
    key(canvas, "keydown", "Enter");
    expect(handlers.onAddCorner).not.toHaveBeenCalled();

    control.destroy();
  });
});
