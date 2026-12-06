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
import { SiteCounter } from "./SiteStatus.tsx";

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
      recentre: () => undefined,
      onFrame: () => off,
      onRotate: () => off,
      onCameraIdle: () => off,
      destroy: () => undefined,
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
  });

describe("SiteCounter (footer)", () => {
  it("states measured versus estimated heights", () => {
    render(<SiteCounter site={{ status: "ok", counts: { measured: 10739, estimated: 1650 } }} />);
    expect(
      screen.getByText(
        "Neighbour heights: 10,739 from map data, 1,650 estimated (3 storeys × 3.5 m).",
      ),
    ).toBeTruthy();
  });

  it("says nothing while loading or when the city is unavailable", () => {
    const { container, rerender } = render(<SiteCounter site={{ status: "loading" }} />);
    expect(container.textContent).toBe("");
    rerender(<SiteCounter site={{ status: "unavailable" }} />);
    expect(container.textContent).toBe("");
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
    const last = drawn.at(-1);
    expect(last?.hidden).toEqual(new Set([1]));
    expect(last?.data).toBe(DATA);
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
    expect(drawn.at(-1)).toBeNull();
    expect(screen.getByRole("status", { name: "Result" })).toBeTruthy();
    expect(screen.queryByText(/Neighbour heights/)).toBeNull();
  });

  it("a plot outside the data's extent is treated as unavailable", async () => {
    fakeWebGL2();
    const far: SiteLoad = { status: "ok", data: { ...DATA, bbox: [0, 0, 1, 1] } };
    const { container } = render(<App store={syncStore()} loadSite={() => Promise.resolve(far)} />);
    expect(
      await screen.findByText("The surrounding city could not load; plot and results still work."),
    ).toBeTruthy();
    expect(container.querySelector("[data-status]")?.getAttribute("data-site")).toBe("unavailable");
  });
});
