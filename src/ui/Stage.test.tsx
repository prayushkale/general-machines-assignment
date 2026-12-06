// Story 6 on the stage (Stage 9 nits): crossing edges show red while corners are still being
// placed, and clearing the plot returns the camera to the top-down view for the next drawing.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import type { StageMap, StageMapOptions } from "../map/maplibre.ts";
import { createAppStore, type AppStore } from "../state/store.ts";
import { Stage } from "./Stage.tsx";

const stageMap = vi.hoisted(() => ({
  current: null as StageMap | null,
  opts: null as StageMapOptions | null,
}));
/** The stand-in map's spies, kept apart so tests never pull methods off the map object. */
const spies = { setDraw: vi.fn(), setView: vi.fn(), setNeighbours: vi.fn() };
vi.mock("../map/maplibre.ts", () => ({
  createStageMap: (opts: StageMapOptions) => {
    stageMap.opts = opts;
    return stageMap.current;
  },
}));

function fakeStageMap(): StageMap {
  const off = () => undefined;
  return {
    update: vi.fn(),
    setSite: vi.fn(),
    setView: spies.setView,
    setNeighbours: spies.setNeighbours,
    setLots: vi.fn(),
    showLot: vi.fn(),
    onLotClick: () => () => undefined,
    recentre: vi.fn(),
    onFrame: () => off,
    onRotate: () => off,
    onZoom: () => off,
    onCameraIdle: () => off,
    destroy: vi.fn(),
    clear: vi.fn(),
    setDraw: spies.setDraw,
    goTo: vi.fn(),
    camera: () => ({ center: [100.54, 13.745], zoom: 16, bearing: 0, pitch: 0 }),
  };
}

beforeEach(() => {
  const gl = { getExtension: () => ({ loseContext: () => undefined }) };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((id: string) =>
    id === "webgl2" ? gl : null) as never);
  spies.setDraw.mockReset();
  spies.setView.mockReset();
  spies.setNeighbours.mockReset();
  stageMap.current = fakeStageMap();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);

async function mount(): Promise<{ store: AppStore }> {
  const store = createAppStore((cb) => {
    cb();
  }, "ratchadamri");
  render(<Stage store={store} site={{ status: "loading" }} />);
  await screen.findByRole("button", { name: "Recentre on the plot" });
  return { store };
}

it("a bow-tie being drawn is marked invalid before it is confirmed", async () => {
  const { store } = await mount();
  act(() => {
    store.getState().startDrawing();
    for (const c of [at(-20, -20), at(20, 20), at(20, -20), at(-20, 20)])
      store.getState().addCorner(c);
  });
  expect(spies.setDraw).toHaveBeenLastCalledWith(
    expect.objectContaining({ mode: "drawing", invalid: true }),
  );
});

it("clearing the plot switches the map to top-down", async () => {
  const { store } = await mount();
  spies.setView.mockClear();
  act(() => {
    store.getState().clearPlot();
  });
  expect(spies.setView).toHaveBeenCalledWith("plan");
});

it("counts camera moves on the stage, for the no-camera-move check (US3-6)", async () => {
  let report: ((idle: boolean) => void) | null = null;
  const map = fakeStageMap();
  map.onCameraIdle = (listener) => {
    report = listener;
    return () => undefined;
  };
  stageMap.current = map;
  await mount();
  const el = document.querySelector("[data-status]");
  act(() => {
    report?.(false);
    report?.(true);
    report?.(false);
    report?.(true);
  });
  expect(el?.getAttribute("data-camera-moves")).toBe("2");
  expect(el?.getAttribute("data-camera-idle")).toBe("true");
});

it("an empty first load waits top-down; the example then shows in 3D (PK-57 AC1)", async () => {
  const store = createAppStore((cb) => {
    cb();
  });
  render(<Stage store={store} site={{ status: "loading" }} />);
  await screen.findByRole("region", { name: "No plot yet" });
  await vi.waitFor(() => {
    expect(document.querySelector("[data-status]")?.getAttribute("data-status")).toBe("ready");
  });
  // Let the stage subscribe to the store (a passive effect after the map is set).
  await act(() => Promise.resolve());
  // The map itself is created top-down when there is no plot (maplibre.ts); nothing to switch.
  expect(spies.setView).not.toHaveBeenCalled();
  act(() => {
    store.getState().setPreset("ratchadamri");
  });
  expect(spies.setView).toHaveBeenCalledWith("3d");
  const view = await screen.findByRole("button", { name: "3D" });
  expect(view.getAttribute("aria-pressed")).toBe("true");
});

it("the example clicked while the map is still loading shows 3D once it is ready (Stage 9)", async () => {
  const store = createAppStore((cb) => {
    cb();
  });
  render(<Stage store={store} site={{ status: "loading" }} />);
  // Before the map chunk resolves: no store subscription yet.
  act(() => {
    store.getState().setPreset("ratchadamri");
  });
  const view = await screen.findByRole("button", { name: "3D" });
  expect(view.getAttribute("aria-pressed")).toBe("true");
  expect(document.querySelector("[data-status]")?.getAttribute("data-view")).toBe("3d");
});

it("a restored session opens the map on its saved view and camera (PK-58)", async () => {
  const camera = { center: [100.541, 13.746] as LngLat, zoom: 18.5, bearing: 30, pitch: 60 };
  const store = createAppStore((cb) => {
    cb();
  }, "ratchadamri");
  act(() => {
    store.getState().setView("plan");
    store.getState().setCamera(camera);
  });
  render(<Stage store={store} site={{ status: "loading" }} />);
  await screen.findByRole("button", { name: "Recentre on the plot" });
  expect(stageMap.opts?.initialView).toBe("plan");
  expect(stageMap.opts?.initialCamera).toEqual(camera);
  expect(document.querySelector("[data-status]")?.getAttribute("data-view")).toBe("plan");
});

it("the settled camera and the Plan|3D toggle are kept in the store, to be saved (PK-58)", async () => {
  let report: ((idle: boolean) => void) | null = null;
  const map = fakeStageMap();
  map.onCameraIdle = (listener) => {
    report = listener;
    return () => undefined;
  };
  map.camera = () => ({ center: [100.55, 13.75], zoom: 17, bearing: 12, pitch: 45 });
  stageMap.current = map;
  const { store } = await mount();
  act(() => {
    report?.(true);
  });
  expect(store.getState().camera).toEqual({
    center: [100.55, 13.75],
    zoom: 17,
    bearing: 12,
    pitch: 45,
  });
  spies.setView.mockClear();
  act(() => {
    screen.getByRole("button", { name: "Plan" }).click();
  });
  expect(store.getState().view).toBe("plan");
  expect(spies.setView).toHaveBeenCalledWith("plan");
});

it("PK-62: Neighbours Solid / Ghost / Off shows in 3D only, and drives the map and the store", async () => {
  const { store } = await mount();
  act(() => {
    store.getState().setView("3d");
  });
  const group = screen.getByRole("group", { name: "Neighbours" });
  expect([...group.querySelectorAll("button")].map((b) => b.textContent)).toEqual([
    "Solid",
    "Ghost",
    "Off",
  ]);
  expect(spies.setNeighbours).toHaveBeenLastCalledWith("solid");
  act(() => {
    screen.getByRole("button", { name: "Ghost" }).click();
  });
  expect(store.getState().neighbours).toBe("ghost");
  expect(spies.setNeighbours).toHaveBeenLastCalledWith("ghost");
  expect(screen.getByRole("button", { name: "Ghost" }).getAttribute("aria-pressed")).toBe("true");
  act(() => {
    store.getState().setView("plan");
  });
  expect(screen.queryByRole("group", { name: "Neighbours" })).toBeNull();
});

it("PK-62: a restored Neighbours setting reaches the map when it is created", async () => {
  const store = createAppStore((cb) => {
    cb();
  }, "ratchadamri");
  store.getState().setNeighbours("off");
  render(<Stage store={store} site={{ status: "loading" }} />);
  await screen.findByRole("button", { name: "Recentre on the plot" });
  expect(spies.setNeighbours).toHaveBeenLastCalledWith("off");
});
