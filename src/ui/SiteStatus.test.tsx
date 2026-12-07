// Story 5 UI (T061, DESIGN §8 Stage row, §6 footer): the surrounding city loads after the first
// result, buildings on the plot are hidden, the footer counts measured vs estimated heights, and
// a failed load leaves the plot, envelope and designs working with the "could not load" chip.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SiteData, SiteLoad } from "../data/loaders.ts";
import { toLngLat, toLocal, type Vec2 } from "../domain/index.ts";
import type { SiteLayerData } from "../map/siteLayers.ts";
import type { StageMap, StageMapOptions } from "../map/maplibre.ts";
import { PRESETS } from "../state/presets.ts";
import { createAppStore } from "../state/store.ts";
import { App } from "./App.tsx";
import { CITY_FAILED, CITY_OUT_OF_RANGE, SiteCounter } from "./SiteStatus.tsx";

const mapChunk = vi.hoisted(() => ({
  opts: undefined as StageMapOptions | undefined,
  setSite: undefined as ((site: SiteLayerData | null) => void) | undefined,
}));
vi.mock("../map/maplibre.ts", () => ({
  createStageMap: (opts: StageMapOptions): StageMap => {
    mapChunk.opts = opts;
    const off = () => undefined;
    return {
      update: () => undefined,
      setSite: (site) => mapChunk.setSite?.(site),
      setView: () => undefined,
      setNeighbours: () => undefined,
      setBaseLayer: () => undefined,
      setLots: () => undefined,
      showLot: () => undefined,
      onLotClick: () => () => undefined,
      recentre: () => undefined,
      replayBuild: () => undefined,
      onBuild: () => off,
      onFrame: () => off,
      setHighlight: () => undefined,
      highlightAnchor: () => null,
      onRotate: () => off,
      onZoom: () => off,
      onCameraIdle: () => off,
      destroy: () => undefined,
      clear: () => undefined,
      setDraw: () => undefined,
      goTo: () => undefined,
      startWalk: () => undefined,
      holdWalk: () => undefined,
      exitWalk: () => undefined,
      onWalk: () => off,
      camera: () => ({ center: [100.54, 13.745], zoom: 16, bearing: 0, pitch: 0 }),
    };
  },
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mapChunk.setSite = undefined;
});

function fakeWebGL2(): void {
  const gl = { getExtension: () => ({ loseContext: () => undefined }) };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((id: string) =>
    id === "webgl2" ? gl : null) as never);
}

const benchmark = PRESETS.find((p) => p.id === "ratchadamri");
if (!benchmark) throw new Error("preset");
const { origin } = toLocal(benchmark.plot);
const square = (x: number, y: number): [number, number][] =>
  (
    [
      [x - 4, y - 4],
      [x + 4, y - 4],
      [x + 4, y + 4],
      [x - 4, y + 4],
      [x - 4, y - 4],
    ] as Vec2[]
  ).map((p) => [...toLngLat(origin, p)]);

/** One building on the benchmark plot (hidden), two measured and one estimated around it. */
const DATA: SiteData = {
  bbox: [100.5, 13.7, 100.6, 13.8],
  buildings: {
    type: "FeatureCollection",
    bbox: [100.5, 13.7, 100.6, 13.8],
    features: [
      { id: 1, at: [0, 0], hs: "bma" },
      { id: 2, at: [150, 0], hs: "bma" },
      { id: 3, at: [0, 150], hs: "osm" },
      { id: 4, at: [-150, 0], hs: "estimate" },
    ].map(({ id, at, hs }) => ({
      type: "Feature" as const,
      properties: { id, h: 20, hs: hs as "bma" | "osm" | "estimate" },
      geometry: { type: "Polygon" as const, coordinates: [square(at[0] ?? 0, at[1] ?? 0)] },
    })),
  },
  roads: { type: "FeatureCollection", bbox: [100.5, 13.7, 100.6, 13.8], features: [] },
};

const syncStore = () =>
  createAppStore((cb) => {
    cb();
  }, "ratchadamri");

describe("SiteCounter (footer)", () => {
  it("states measured versus estimated heights", () => {
    render(<SiteCounter site={{ status: "ok", counts: { measured: 10739, estimated: 1650 } }} />);
    expect(
      screen.getByText(
        "Neighbour heights: 10,739 from map data, 1,650 estimated (3 storeys × 3.5 m).",
      ),
    ).toBeTruthy();
  });

  it("keeps its line while loading or when the city is unavailable (no layout shift)", () => {
    const { container, rerender } = render(<SiteCounter site={{ status: "loading" }} />);
    expect(container.querySelector("p")?.textContent).toBe("Neighbour heights: loading…");
    rerender(<SiteCounter site={{ status: "unavailable" }} />);
    const p = container.querySelector("p");
    expect(p).not.toBeNull();
    expect(p?.textContent).toBe("");
    expect(p?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("the surrounding city in the app", () => {
  it("draws the city with the plot's building hidden, and counts the rest in the footer", async () => {
    fakeWebGL2();
    const drawn: (SiteLayerData | null)[] = [];
    mapChunk.setSite = (s) => drawn.push(s);
    const ok: SiteLoad = { status: "ok", data: DATA };
    const { container } = render(<App store={syncStore()} loadSite={() => Promise.resolve(ok)} />);
    expect(
      await screen.findByText(
        "Neighbour heights: 2 from map data, 1 estimated (3 storeys × 3.5 m).",
      ),
    ).toBeTruthy();
    // The footer and the map draw are separate async steps (the map chunk is a lazy import, and
    // setSite runs in an effect), so wait for the draw too: on a slow CI runner it lands later.
    await vi.waitFor(() => {
      expect(drawn.at(-1)?.hidden).toEqual(new Set([1]));
    });
    expect(drawn.at(-1)?.data).toBe(DATA);
    const stage = container.querySelector("[data-status]");
    expect(stage?.getAttribute("data-site")).toBe("ok");
    expect(stage?.getAttribute("data-site-hidden")).toBe("1");
  });

  it("keeps 'Loading surrounding city…' until the city data arrives, even after the basemap", async () => {
    fakeWebGL2();
    let resolve: (r: SiteLoad) => void = () => undefined;
    const pending = new Promise<SiteLoad>((r) => {
      resolve = r;
    });
    render(<App store={syncStore()} loadSite={() => pending} />);
    await screen.findByRole("button", { name: "Recentre on the plot" });
    act(() => {
      mapChunk.opts?.onBasemap("loaded");
    });
    expect(screen.getByText("Loading surrounding city…")).toBeTruthy();
    await act(async () => {
      resolve({ status: "ok", data: DATA });
      await pending;
    });
    expect(screen.queryByText("Loading surrounding city…")).toBeNull();
  });

  it("a failed load shows the 'could not load' chip; rules and designs still work", async () => {
    fakeWebGL2();
    const drawn: (SiteLayerData | null)[] = [];
    mapChunk.setSite = (s) => drawn.push(s);
    const failed: SiteLoad = { status: "unavailable", code: "SITE_DATA_UNAVAILABLE", reason: "x" };
    render(<App store={syncStore()} loadSite={() => Promise.resolve(failed)} />);
    expect(
      await screen.findByText("The surrounding city could not load; plot and results still work."),
    ).toBeTruthy();
    // The chip and the map draw are separate async steps (the map chunk is a lazy import that
    // can land after the failed load), so wait for the map to arrive too (PK-78). It must only
    // ever have been told "no city", whichever of the two came first.
    await vi.waitFor(() => {
      expect(drawn.length).toBeGreaterThan(0);
    });
    expect(drawn.every((s) => s === null)).toBe(true);
    expect(screen.getByRole("status", { name: "Result" })).toBeTruthy();
    expect(screen.queryByText(/Neighbour heights/)).toBeNull();
  });

  it("announces the failure to screen readers in the same live region as 'Loading…'", async () => {
    fakeWebGL2();
    let resolve: (r: SiteLoad) => void = () => undefined;
    const pending = new Promise<SiteLoad>((r) => {
      resolve = r;
    });
    render(<App store={syncStore()} loadSite={() => pending} />);
    // Once the 3D view is up, the chip lives in the overlays' status column for good.
    await screen.findByRole("button", { name: "Recentre on the plot" });
    const region = screen.getByText("Loading surrounding city…").closest("[role=status]");
    expect(region).not.toBeNull();
    await act(async () => {
      resolve({ status: "unavailable", code: "SITE_DATA_UNAVAILABLE", reason: "x" });
      await pending;
    });
    expect(region?.isConnected).toBe(true);
    expect(region?.getAttribute("role")).toBe("status");
    expect(region?.textContent).toBe(CITY_FAILED);
  });

  it("a plot the data does not reach says so (not 'could not load')", async () => {
    fakeWebGL2();
    const far: SiteLoad = { status: "ok", data: { ...DATA, bbox: [0, 0, 1, 1] } };
    const { container } = render(<App store={syncStore()} loadSite={() => Promise.resolve(far)} />);
    expect(await screen.findByText(CITY_OUT_OF_RANGE)).toBeTruthy();
    expect(screen.queryByText(CITY_FAILED)).toBeNull();
    expect(container.querySelector("[data-status]")?.getAttribute("data-site")).toBe("unavailable");
  });

  it("a loader that rejects shows 'could not load' instead of loading forever", async () => {
    fakeWebGL2();
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<App store={syncStore()} loadSite={() => Promise.reject(new Error("boom"))} />);
    expect(await screen.findByText(CITY_FAILED)).toBeTruthy();
    expect(error).toHaveBeenCalled();
  });

  it("an error while placing the city is contained: the chip shows, results still work", async () => {
    fakeWebGL2();
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const broken = {
      ...DATA,
      buildings: {
        ...DATA.buildings,
        get features(): never {
          throw new Error("bad geometry");
        },
      },
    } as SiteData;
    render(
      <App store={syncStore()} loadSite={() => Promise.resolve({ status: "ok", data: broken })} />,
    );
    expect(await screen.findByText(CITY_FAILED)).toBeTruthy();
    expect(screen.getByRole("status", { name: "Result" })).toBeTruthy();
    expect(error).toHaveBeenCalled();
  });

  it("cancels the download when the app goes away", async () => {
    fakeWebGL2();
    let seen: AbortSignal | undefined;
    const { unmount } = render(
      <App
        store={syncStore()}
        loadSite={(signal) => {
          seen = signal;
          return new Promise<SiteLoad>(() => undefined);
        }}
      />,
    );
    await screen.findByText("Loading surrounding city…");
    expect(seen?.aborted).toBe(false);
    unmount();
    expect(seen?.aborted).toBe(true);
  });

  it("PK-50: lazily loads building tiles only when a plot outside the preset area is shown", async () => {
    fakeWebGL2();
    const drawn: (SiteLayerData | null)[] = [];
    mapChunk.setSite = (s) => drawn.push(s);
    const farPlot: [number, number][] = [
      [100.515, 13.715],
      [100.5155, 13.715],
      [100.5155, 13.7155],
      [100.515, 13.7155],
    ];
    const tileData: SiteData = {
      bbox: [100.5, 13.7, 100.56, 13.76],
      buildings: {
        type: "FeatureCollection",
        bbox: [100.5, 13.7, 100.56, 13.76],
        features: [
          {
            type: "Feature",
            properties: { id: 99, h: 35, hs: "bma" },
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [100.516, 13.715],
                  [100.5161, 13.715],
                  [100.5161, 13.7151],
                  [100.516, 13.715],
                ],
              ],
            },
          },
        ],
      },
      roads: DATA.roads,
    };
    const loadForKey = vi.fn(() => Promise.resolve<SiteLoad>({ status: "ok", data: tileData }));
    // Preset bbox covers Ratchadamri only; fullBBox covers farPlot too.
    const presetOnly: SiteData = {
      ...DATA,
      bbox: [100.535, 13.739, 100.547, 13.752],
      tiles: {
        fullBBox: [100.5, 13.7, 100.56, 13.76],
        keyForPlot: (plot) => (plot[0]?.[0] === 100.515 ? "site-buildings-0-0.geojson" : null),
        peekForKey: () => undefined,
        loadForKey,
      },
    };
    const store = syncStore();
    render(
      <App
        store={store}
        loadSite={() => Promise.resolve({ status: "ok", data: presetOnly })}
        loadPlan={() => Promise.resolve({ status: "unavailable", reason: "test" })}
      />,
    );
    // Preset loads with zero lazy tile requests.
    expect(
      await screen.findByText(
        "Neighbour heights: 2 from map data, 1 estimated (3 storeys × 3.5 m).",
      ),
    ).toBeTruthy();
    expect(loadForKey).not.toHaveBeenCalled();

    // Switching to a plot outside the preset bbox triggers the lazy tile load.
    act(() => {
      store.getState().adoptPlot(farPlot);
    });
    expect(
      await screen.findByText(
        "Neighbour heights: 1 from map data, 0 estimated (3 storeys × 3.5 m).",
      ),
    ).toBeTruthy();
    expect(loadForKey).toHaveBeenCalledTimes(1);
    expect(loadForKey).toHaveBeenCalledWith("site-buildings-0-0.geojson", expect.any(AbortSignal));
    await vi.waitFor(() => {
      expect(drawn.at(-1)?.data).toBe(tileData);
    });

    // Moving outside fullBBox shows out-of-range without calling loadForKey again.
    act(() => {
      store.getState().adoptPlot([
        [100.8, 13.9],
        [100.801, 13.9],
        [100.801, 13.901],
      ]);
    });
    expect(await screen.findByText(CITY_OUT_OF_RANGE)).toBeTruthy();
    expect(loadForKey).toHaveBeenCalledTimes(1);
  });

  it("PK-50 Stage 9: a failed lazy tile shows 'could not load', clears on leave, and retries cleanly on return", async () => {
    fakeWebGL2();
    const farPlot: [number, number][] = [
      [100.515, 13.715],
      [100.5155, 13.715],
      [100.5155, 13.7155],
      [100.515, 13.7155],
    ];
    const tileData: SiteData = {
      bbox: [100.5, 13.7, 100.56, 13.76],
      buildings: {
        type: "FeatureCollection",
        bbox: [100.5, 13.7, 100.56, 13.76],
        features: [
          {
            type: "Feature",
            properties: { id: 99, h: 35, hs: "bma" },
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [100.516, 13.715],
                  [100.5161, 13.715],
                  [100.5161, 13.7151],
                  [100.516, 13.715],
                ],
              ],
            },
          },
        ],
      },
      roads: DATA.roads,
    };
    let resolveRetry: (r: SiteLoad) => void = () => undefined;
    const retryPending = new Promise<SiteLoad>((r) => {
      resolveRetry = r;
    });
    let calls = 0;
    const signals: AbortSignal[] = [];
    const loadForKey = vi.fn((_key: string, signal?: AbortSignal) => {
      if (signal) signals.push(signal);
      calls += 1;
      return calls === 1
        ? Promise.resolve<SiteLoad>({
            status: "unavailable",
            code: "SITE_DATA_UNAVAILABLE",
            reason: "503",
          })
        : retryPending;
    });
    const presetOnly: SiteData = {
      ...DATA,
      bbox: [100.535, 13.739, 100.547, 13.752],
      tiles: {
        fullBBox: [100.5, 13.7, 100.56, 13.76],
        keyForPlot: (plot) => (plot[0]?.[0] === 100.515 ? "site-buildings-0-0.geojson" : null),
        peekForKey: () => undefined,
        loadForKey,
      },
    };
    const store = syncStore();
    render(
      <App
        store={store}
        loadSite={() => Promise.resolve({ status: "ok", data: presetOnly })}
        loadPlan={() => Promise.resolve({ status: "unavailable", reason: "test" })}
      />,
    );
    await screen.findByText("Neighbour heights: 2 from map data, 1 estimated (3 storeys × 3.5 m).");
    await screen.findByRole("button", { name: "Recentre on the plot" });
    act(() => {
      mapChunk.opts?.onBasemap("loaded");
    });

    // First visit to farPlot fails -> shows CITY_FAILED.
    act(() => {
      store.getState().adoptPlot(farPlot);
    });
    expect(await screen.findByText(CITY_FAILED)).toBeTruthy();

    // Switch back to Ratchadamri -> cleans up previous failed tileLoad & aborts signal.
    act(() => {
      store.getState().setPreset("ratchadamri");
    });
    expect(
      await screen.findByText(
        "Neighbour heights: 2 from map data, 1 estimated (3 storeys × 3.5 m).",
      ),
    ).toBeTruthy();
    expect(signals[0]?.aborted).toBe(true);

    // Return to farPlot -> must show Loading (NOT stale CITY_FAILED) while retry is in flight!
    act(() => {
      store.getState().adoptPlot(farPlot);
    });
    expect(await screen.findByText("Loading surrounding city…")).toBeTruthy();
    expect(screen.queryByText(CITY_FAILED)).toBeNull();

    await act(async () => {
      resolveRetry({ status: "ok", data: tileData });
      await retryPending;
    });
    expect(
      await screen.findByText(
        "Neighbour heights: 1 from map data, 0 estimated (3 storeys × 3.5 m).",
      ),
    ).toBeTruthy();
  });
});
