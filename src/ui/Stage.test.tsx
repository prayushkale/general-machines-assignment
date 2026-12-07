// Story 6 on the stage (Stage 9 nits): crossing edges show red while corners are still being
// placed, and clearing the plot returns the camera to the top-down view for the next drawing.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import type { BuildState } from "../map/cinematic.ts";
import type { StageMap, StageMapOptions } from "../map/maplibre.ts";
import { buildProgress, onBuildReady } from "../state/build.ts";
import { createAppStore, type AppStore } from "../state/store.ts";
import type { VacantLotCollection } from "../data/schemas.ts";
import { createLotFinder } from "./lotFinder.ts";
import { Stage } from "./Stage.tsx";

const stageMap = vi.hoisted(() => ({
  current: null as StageMap | null,
  opts: null as StageMapOptions | null,
}));
/** The stand-in map's spies, kept apart so tests never pull methods off the map object. */
const spies = {
  setDraw: vi.fn(),
  setView: vi.fn(),
  setNeighbours: vi.fn(),
  setBaseLayer: vi.fn(),
  setLots: vi.fn(),
  showLot: vi.fn(),
  lotClick: null as ((id: number) => void) | null,
  replayBuild: vi.fn(),
  build: null as ((state: BuildState) => void) | null,
};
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
    setBaseLayer: spies.setBaseLayer,
    setLots: spies.setLots,
    showLot: spies.showLot,
    onLotClick: (listener) => {
      spies.lotClick = listener;
      return () => (spies.lotClick = null);
    },
    recentre: vi.fn(),
    replayBuild: spies.replayBuild,
    onBuild: (listener) => {
      spies.build = listener;
      return () => (spies.build = null);
    },
    onFrame: () => off,
    setHighlight: vi.fn(),
    highlightAnchor: () => null,
    onRotate: () => off,
    onZoom: () => off,
    onCameraIdle: () => off,
    destroy: vi.fn(),
    clear: vi.fn(),
    setDraw: spies.setDraw,
    goTo: vi.fn(),
    startWalk: vi.fn(),
    holdWalk: vi.fn(),
    exitWalk: vi.fn(),
    onWalk: () => off,
    camera: () => ({ center: [100.54, 13.745], zoom: 16, bearing: 0, pitch: 0 }),
  };
}

beforeEach(() => {
  // PK-105: a real key in .env.local would turn the link-outs into preview buttons.
  vi.stubEnv("VITE_GOOGLE_MAPS_KEY", "");
  const gl = { getExtension: () => ({ loseContext: () => undefined }) };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((id: string) =>
    id === "webgl2" ? gl : null) as never);
  spies.setDraw.mockReset();
  spies.setView.mockReset();
  spies.setNeighbours.mockReset();
  spies.setBaseLayer.mockReset();
  spies.replayBuild.mockReset();
  stageMap.current = fakeStageMap();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);

async function mount(): Promise<{ store: AppStore }> {
  const store = createAppStore((cb) => {
    cb();
  }, "ratchadamri");
  render(<Stage store={store} site={{ status: "loading" }} />);
  await screen.findByRole("button", { name: "Recentre on the plot" });
  // The button is in the DOM before React runs the stage's passive effects (its map and store
  // subscriptions); flush them, or a test can act before anything listens.
  await act(() => Promise.resolve());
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
  // PK-94: the button is in the DOM before React runs the effect that hands the setting to the
  // new map, and under load the check could run in between (the spy had no call yet). Wait for it.
  await vi.waitFor(() => {
    expect(spies.setNeighbours).toHaveBeenLastCalledWith("off");
  });
  // The map is told only the restored setting (no Solid call first).
  expect(spies.setNeighbours.mock.calls).toEqual([["off"]]);
});

it("PK-64: the lots reach the map, and each lot chosen (Find, Next, a click) is flown to", async () => {
  spies.setLots.mockReset();
  spies.showLot.mockReset();
  const ring = (x: number): [number, number][] => [
    [100.54 + x, 13.745],
    [100.5402 + x, 13.745],
    [100.5402 + x, 13.7452],
    [100.54 + x, 13.745],
  ];
  const lots: VacantLotCollection = {
    type: "FeatureCollection",
    features: [1, 2].map((id) => ({
      type: "Feature" as const,
      properties: { id, osm: `way/${String(id)}`, kind: "construction" as const },
      geometry: { type: "Polygon" as const, coordinates: [ring(id * 0.001)] },
    })),
  };
  const store = createAppStore((cb) => {
    cb();
  });
  store.getState().setView("3d");
  const finder = createLotFinder(() => Promise.resolve({ status: "ok", lots }));
  render(<Stage store={store} site={{ status: "loading" }} finder={finder} />);
  await vi.waitFor(() => {
    expect(spies.setLots).toHaveBeenLastCalledWith(lots);
  });
  await act(() => finder.getState().find([100.54, 13.745]));
  expect(spies.showLot).toHaveBeenLastCalledWith(lots.features[0], expect.anything());
  // Looking at lots is top-down.
  expect(store.getState().view).toBe("plan");
  act(() => {
    finder.getState().next();
  });
  expect(spies.showLot).toHaveBeenLastCalledWith(lots.features[1], expect.anything());
  act(() => {
    finder.getState().close();
  });
  expect(spies.showLot).toHaveBeenLastCalledWith(null, expect.anything());
  act(() => {
    spies.lotClick?.(2);
  });
  expect(spies.showLot).toHaveBeenLastCalledWith(lots.features[1], expect.anything());
  expect(screen.getByRole("region", { name: "Empty lots" })).toBeTruthy();
});

it("PK-65: with no Esri key there is no Satellite toggle, and the map gets no key", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "");
  await mount();
  expect(screen.queryByRole("group", { name: "Base map" })).toBeNull();
  expect(stageMap.opts?.satelliteKey).toBeNull();
});

it("PK-65: with an Esri key, Map / Satellite drives the map's base layer", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "TESTKEY");
  await mount();
  expect(stageMap.opts?.satelliteKey).toBe("TESTKEY");
  const group = screen.getByRole("group", { name: "Base map" });
  expect([...group.querySelectorAll("button")].map((b) => b.textContent)).toEqual([
    "Map",
    "Satellite",
  ]);
  expect(spies.setBaseLayer).toHaveBeenLastCalledWith("map");
  act(() => {
    screen.getByRole("button", { name: "Satellite" }).click();
  });
  expect(spies.setBaseLayer).toHaveBeenLastCalledWith("satellite");
  expect(screen.getByRole("button", { name: "Satellite" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
});

it("PK-65: imagery that fails to load goes back to the map and says so", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "BADKEY");
  await mount();
  act(() => {
    screen.getByRole("button", { name: "Satellite" }).click();
  });
  act(() => {
    stageMap.opts?.onSatelliteError();
  });
  expect(spies.setBaseLayer).toHaveBeenLastCalledWith("map");
  expect(screen.queryByRole("group", { name: "Base map" })).toBeNull();
  expect(screen.getByText("Satellite imagery is unavailable.")).toBeTruthy();
});

it("PK-65: the Satellite toggle is there before any plot, to look for empty lots", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "TESTKEY");
  const store = createAppStore((cb) => {
    cb();
  });
  render(<Stage store={store} site={{ status: "loading" }} />);
  expect(await screen.findByRole("group", { name: "Base map" })).toBeTruthy();
  // The link-outs need a plot to point at.
  expect(screen.queryByRole("link", { name: /Street View/ })).toBeNull();
});

it("PK-65: Google Maps and Street View open in a new tab at the plot, with no key", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "");
  await mount();
  const maps = screen.getByRole("link", { name: /Google Maps/ });
  const street = screen.getByRole("link", { name: /Street View/ });
  expect(maps.getAttribute("href")).toMatch(
    /^https:\/\/www\.google\.com\/maps\/@\?api=1&map_action=map&center=13\.\d+,100\.\d+&zoom=19&basemap=satellite$/,
  );
  expect(street.getAttribute("href")).toMatch(
    /^https:\/\/www\.google\.com\/maps\/@\?api=1&map_action=pano&viewpoint=13\.\d+,100\.\d+&heading=\d+&pitch=0&fov=90$/,
  );
  for (const link of [maps, street]) {
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("href")).not.toMatch(/key=/);
  }
});

it("PK-65 Stage 9: 'Powered by Esri' stays on screen while the imagery shows", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "TESTKEY");
  await mount();
  expect(screen.queryByText("Powered by Esri")).toBeNull();
  act(() => {
    screen.getByRole("button", { name: "Satellite" }).click();
  });
  expect(screen.getByText("Powered by Esri")).toBeTruthy();
  act(() => {
    screen.getByRole("button", { name: "Map" }).click();
  });
  expect(screen.queryByText("Powered by Esri")).toBeNull();
});

it("PK-65 Stage 9: the 'unavailable' message lands in a status region that was already there", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "BADKEY");
  await mount();
  const status = screen.getByTestId("satellite-status");
  expect(status.getAttribute("role")).toBe("status");
  expect(status.textContent).toBe("");
  act(() => {
    stageMap.opts?.onSatelliteError();
  });
  expect(screen.getByTestId("satellite-status")).toBe(status);
  expect(status.textContent).toBe("Satellite imagery is unavailable.");
});

it("PK-65 Stage 9: the link-outs say they open a new tab", async () => {
  vi.stubEnv("VITE_ESRI_KEY", "");
  await mount();
  expect(
    screen.getByRole("link", { name: "Open in Google Maps (opens in a new tab)" }),
  ).toBeTruthy();
  expect(screen.getByRole("link", { name: "Street View (opens in a new tab)" })).toBeTruthy();
});

it("PK-105: with a Google Maps key, Street View opens the preview card on the stage", async () => {
  vi.stubEnv("VITE_GOOGLE_MAPS_KEY", "AIzaTEST");
  await mount();
  expect(screen.queryByRole("region", { name: "Map preview" })).toBeNull();
  act(() => {
    screen.getByRole("button", { name: "Street View preview" }).click();
  });
  const card = screen.getByRole("region", { name: "Map preview" });
  expect(card.closest("[data-status]")).toBeTruthy();
  expect(card.querySelector("iframe")?.getAttribute("src")).toMatch(
    /^https:\/\/www\.google\.com\/maps\/embed\/v1\/streetview\?key=AIzaTEST&location=13\.\d+,100\.\d+&heading=\d+&pitch=0&fov=90$/,
  );
  act(() => {
    screen.getByRole("button", { name: "Close map preview" }).click();
  });
  expect(screen.queryByRole("region", { name: "Map preview" })).toBeNull();
});

it("PK-105: with no Google Maps key there is no preview card, only the new-tab links", async () => {
  vi.stubEnv("VITE_GOOGLE_MAPS_KEY", "");
  await mount();
  expect(screen.queryByRole("button", { name: "Street View preview" })).toBeNull();
  expect(screen.getByRole("link", { name: "Street View (opens in a new tab)" })).toBeTruthy();
  expect(document.querySelector("iframe")).toBeNull();
});

it("PK-105 Stage 9: the card stays closed for the next plot after Start over (AC1)", async () => {
  vi.stubEnv("VITE_GOOGLE_MAPS_KEY", "AIzaTEST");
  const { store } = await mount();
  act(() => {
    screen.getByRole("button", { name: "Street View preview" }).click();
  });
  expect(screen.getByRole("region", { name: "Map preview" })).toBeTruthy();
  act(() => {
    store.getState().clearPlot();
  });
  expect(screen.queryByRole("region", { name: "Map preview" })).toBeNull();
  act(() => {
    store.getState().setPreset("ratchadamri");
  });
  await screen.findByRole("button", { name: "Street View preview" });
  expect(screen.queryByRole("region", { name: "Map preview" })).toBeNull();
});

// PK-67 cinematic build.
it('"Replay build" replays the build in 3D (AC1)', async () => {
  const { store } = await mount();
  act(() => {
    store.getState().setView("plan");
  });
  act(() => {
    screen.getByRole("button", { name: "Replay build" }).click();
  });
  expect(spies.replayBuild).toHaveBeenCalledTimes(1);
  expect(store.getState().view).toBe("3d");
});

it("a new place (a lot used as the plot) switches to 3D for its build; a what-if tweak does not (AC1)", async () => {
  const { store } = await mount();
  act(() => {
    store.getState().adoptPlot([at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)]);
    store.getState().setRoadWidth(20);
    // The zone map is not loaded here: a what-if zone lets the result through.
    store.getState().setZoneOverride("พ.5");
  });
  await vi.waitFor(() => {
    expect(store.getState().lastValidInput?.placeKey).toMatch(/^drawn-/);
  });
  expect(store.getState().view).toBe("3d");
  act(() => {
    store.getState().setView("plan");
    store.getState().setRoadWidth(24);
  });
  expect(store.getState().view).toBe("plan");
});

it('reports the build on the stage and emits "build ready" when it lands (AC4)', async () => {
  await mount();
  const ready = vi.fn();
  const off = onBuildReady(ready);
  const el = document.querySelector("[data-status]");
  act(() => {
    spies.build?.({ phase: "playing", totals: 0.25, key: "ratchadamri" });
  });
  expect(el?.getAttribute("data-build")).toBe("playing");
  expect(buildProgress.get()).toEqual({ playing: true, totals: 0.25 });
  expect(ready).not.toHaveBeenCalled();
  await act(async () => {
    spies.build?.({ phase: "ready", key: "ratchadamri" });
    await Promise.resolve();
  });
  expect(el?.getAttribute("data-build")).toBe("ready");
  expect(buildProgress.get()).toEqual({ playing: false, totals: 1 });
  expect(ready).toHaveBeenCalledWith({ key: "ratchadamri" });
  off();
});
