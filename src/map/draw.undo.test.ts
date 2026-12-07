// PK-60: the pegs follow an undo / redo of a corner drag, but are not rebuilt mid-drag; a drag
// tells the store where it starts and ends, so all its moves are one undo step.
import type { Map as MapLibreMap } from "maplibre-gl";
import { describe, expect, it, vi } from "vitest";
import type { LngLat } from "../domain/index.ts";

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
    return this;
  }
  remove() {
    this.removed = true;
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

const C: LngLat[] = [
  [100.54, 13.74],
  [100.541, 13.74],
  [100.541, 13.741],
  [100.54, 13.741],
];

function setup() {
  made.length = 0;
  const map = {
    on: vi.fn(),
    off: vi.fn(),
    getSource: () => ({ setData: () => Promise.resolve() }),
    getCanvas: () => ({ style: {} }),
    doubleClickZoom: { enable: vi.fn(), disable: vi.fn() },
    project: (p: [number, number]) => ({ x: p[0] * 1e5, y: -p[1] * 1e5 }),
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
  const view = { mode: "editing" as const, invalid: false, frontageEdge: 0 };
  control.set({ ...view, corners: C });
  return { control, handlers, view };
}

/** The corner pegs on the map (PK-51's mid-edge handles left out). */
const live = () =>
  made.filter((m) => !m.removed && !m.element.classList.contains("survey-peg--mid"));

describe("draw control and undo (PK-60)", () => {
  it("a drag reports its start and end around its moves", () => {
    const { handlers } = setup();
    const peg = live()[2] as FakeMarker;
    peg.fire("dragstart");
    peg.fire("drag");
    peg.fire("dragend");
    expect(handlers.onDragStart).toHaveBeenCalledTimes(1);
    expect(handlers.onMoveCorner).toHaveBeenCalledTimes(1);
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
    expect(handlers.onDragStart.mock.invocationCallOrder[0]).toBeLessThan(
      handlers.onMoveCorner.mock.invocationCallOrder[0] as number,
    );
  });

  it("pegs are not rebuilt during a drag", () => {
    const { control, view } = setup();
    const before = live();
    (before[2] as FakeMarker).fire("dragstart");
    control.set({ ...view, corners: C.map((c, i) => (i === 2 ? [c[0] + 1e-4, c[1]] : c)) });
    expect(live()).toEqual(before);
  });

  it("new corners while editing (an undo) re-place the pegs", () => {
    const { control, view } = setup();
    const moved: LngLat[] = C.map((c, i) => (i === 2 ? [c[0] + 1e-4, c[1]] : c));
    control.set({ ...view, corners: moved });
    expect(live()).toHaveLength(4);
    expect(live()[2]?.lngLat).toEqual(moved[2]);
  });

  it("the same corners (a road-edge pick) keep the pegs", () => {
    const { control, view } = setup();
    const before = live();
    control.set({ ...view, corners: C, frontageEdge: 2 });
    expect(live()).toEqual(before);
  });

  it("pegs removed mid-drag (the plot replaced) end the drag", () => {
    const { control, handlers, view } = setup();
    (live()[2] as FakeMarker).fire("dragstart");
    control.set({ ...view, mode: "idle", corners: [] });
    expect(handlers.onDragEnd).toHaveBeenCalledTimes(1);
  });
});
