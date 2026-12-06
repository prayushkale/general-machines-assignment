// Story 6 (T066), Stage 9 E2: the site-data answers for a drawn plot. The queries are mocked so
// each test controls what the zone map, road data and station buffers say (or that they throw).
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlanLoad } from "../data/loaders.ts";
import type { RoadCollection, StationCollection, ZoneCollection } from "../data/schemas.ts";
import * as queries from "../data/siteQueries.ts";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { createAppStore, type AppStore } from "../state/store.ts";
import { usePlotAnswers } from "./usePlotAnswers.ts";
import type { SiteView } from "./useSite.ts";

vi.mock("../data/siteQueries.ts", async (importOriginal) => {
  const real = await importOriginal<typeof queries>();
  return {
    ...real,
    detectZone: vi.fn(),
    stationCoversPlot: vi.fn(),
    suggestRoad: vi.fn(),
  };
});
const detectZone = vi.mocked(queries.detectZone);
const stationCoversPlot = vi.mocked(queries.stationCoversPlot);
const suggestRoad = vi.mocked(queries.suggestRoad);

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];

const PLAN: PlanLoad = {
  status: "ok",
  zones: { type: "FeatureCollection", features: [] } as unknown as ZoneCollection,
  stations: { type: "FeatureCollection", features: [] } as unknown as StationCollection,
};
const ROADS = { type: "FeatureCollection", features: [] } as unknown as RoadCollection;
const SITE_OK = { status: "ok", layer: { data: { roads: ROADS } } } as unknown as SiteView;
const SITE_DOWN: SiteView = { status: "unavailable", code: "SITE_DATA_UNAVAILABLE" };

beforeEach(() => {
  vi.useFakeTimers();
  detectZone.mockReset().mockReturnValue({ code: "พ.5" } as ReturnType<typeof detectZone>);
  stationCoversPlot.mockReset().mockReturnValue(true);
  suggestRoad
    .mockReset()
    .mockReturnValue({ edge: 1, road: { id: 1, name: "Silom Road", lanes: 4 } });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function draw(store: AppStore, corners: readonly LngLat[] = SQUARE) {
  act(() => {
    store.getState().startDrawing();
    for (const c of corners) store.getState().addCorner(c);
    store.getState().confirmDrawing();
  });
}

function mount(site: SiteView = SITE_OK, loadPlan = vi.fn(() => Promise.resolve(PLAN))) {
  const store = createAppStore((cb) => {
    cb();
  }, "ratchadamri");
  renderHook(() => {
    usePlotAnswers(store, site, loadPlan);
  });
  return { store, loadPlan };
}

/** Lets the plan promise settle (its re-render queues the answer timer), then runs due timers. */
async function settle(ms = 0) {
  await act(() => vi.advanceTimersByTimeAsync(0));
  await act(() => vi.advanceTimersByTimeAsync(ms));
}

describe("usePlotAnswers", () => {
  it("loads the zone map once, across two drawn plots", async () => {
    const { store, loadPlan } = mount();
    draw(store);
    await settle();
    expect(store.getState().zone).toEqual({ status: "known", code: "พ.5" });
    draw(
      store,
      SQUARE.map(([x, y]): LngLat => [x + 0.001, y]),
    );
    await settle();
    expect(store.getState().zone).toEqual({ status: "known", code: "พ.5" });
    expect(loadPlan).toHaveBeenCalledTimes(1);
  });

  it("prefills the road edge, name, estimate and station on confirm", async () => {
    const { store } = mount();
    draw(store);
    await settle();
    const s = store.getState();
    expect(s.scenario).toMatchObject({
      frontageEdge: 1,
      roadWidthM: 20,
      roadWidthSource: "estimate",
      nearStation: true,
    });
    expect(s.roadName).toBe("Silom Road");
  });

  it("three quick corner moves re-read the zone once, 250 ms after the last", async () => {
    const { store } = mount();
    draw(store);
    await settle();
    detectZone.mockClear();
    for (const x of [21, 22, 23]) {
      act(() => {
        store.getState().moveCorner(2, at(x, 20));
      });
      await settle(100);
    }
    expect(detectZone).not.toHaveBeenCalled();
    await settle(149);
    expect(detectZone).not.toHaveBeenCalled();
    await settle(1);
    expect(detectZone).toHaveBeenCalledTimes(1);
    // A drag re-reads the zone and station only, never the road.
    expect(suggestRoad).toHaveBeenCalledTimes(1);
  });

  it("a drag keeps the edge, width and station the user set (Stage 9 A3)", async () => {
    const { store } = mount();
    draw(store);
    await settle();
    act(() => {
      store.getState().setFrontageEdge(2);
      store.getState().setRoadWidth(9);
      store.getState().setNearStation(false);
    });
    act(() => {
      store.getState().moveCorner(2, at(25, 25));
    });
    await settle(250);
    expect(detectZone).toHaveBeenCalledTimes(2);
    expect(store.getState().scenario).toMatchObject({
      frontageEdge: 2,
      roadWidthM: 9,
      nearStation: false,
    });
  });

  it("zone map failed to load: zone unavailable, a พ.5 what-if, not 'outside Bangkok'", async () => {
    const { store } = mount(
      SITE_OK,
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
    draw(store);
    await settle();
    act(() => {
      store.getState().setRoadWidth(20);
    });
    const s = store.getState();
    expect(s.zone).toEqual({ status: "unavailable" });
    expect(s.evaluation?.status === "ok" && s.evaluation.notices).toContain("ZONE_WHATIF");
    expect(s.evaluation?.status === "ok" && s.evaluation.notices).not.toContain(
      "OUTSIDE_PLAN_AREA",
    );
  });

  it("after a failed zone map, the next confirmed plot tries again (Stage 9 nit)", async () => {
    const loadPlan = vi
      .fn<() => Promise<PlanLoad>>()
      .mockResolvedValueOnce({ status: "unavailable", reason: "HTTP 503" })
      .mockResolvedValue(PLAN);
    const { store } = mount(SITE_OK, loadPlan);
    draw(store);
    await settle();
    expect(store.getState().zone).toEqual({ status: "unavailable" });
    draw(store);
    await settle();
    expect(loadPlan).toHaveBeenCalledTimes(2);
    expect(store.getState().zone).toEqual({ status: "known", code: "พ.5" });
  });

  it("a throwing road query clears 'Reading the road…' and keeps the zone (Stage 9 A1)", async () => {
    suggestRoad.mockImplementation(() => {
      throw new Error("bad geometry");
    });
    const { store } = mount();
    draw(store);
    await settle();
    const s = store.getState();
    expect(s.zone).toEqual({ status: "known", code: "พ.5" });
    expect(s.roadNote).toBe("Couldn't read the road here; pick the edge and enter the width");
    expect(s.roadName).toBeNull();
    expect(s.scenario.roadWidthM).toBeNull();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("[plot answers]"),
      expect.any(Error),
    );
  });

  it("a throwing zone query marks the zone unavailable but still reads the road (Stage 9 A1)", async () => {
    detectZone.mockImplementation(() => {
      throw new Error("bad geometry");
    });
    const { store } = mount();
    draw(store);
    await settle();
    const s = store.getState();
    expect(s.zone).toEqual({ status: "unavailable" });
    expect(s.roadName).toBe("Silom Road");
    expect(s.scenario.nearStation).toBe(true);
  });

  it("no road near the plot and no road data say different things (Stage 9 B6)", async () => {
    suggestRoad.mockReturnValue({ edge: -1, road: null });
    const near = mount();
    draw(near.store);
    await settle();
    expect(near.store.getState().roadNote).toBe(
      "No mapped road near the plot; pick the road edge and enter the width",
    );
    cleanup();

    const down = mount(SITE_DOWN);
    draw(down.store);
    await settle();
    expect(down.store.getState().roadNote).toBe(
      "Road data unavailable; pick the road edge and enter the width",
    );
  });
});

describe("a drawn plot restored from the session (PK-58)", () => {
  function restored(stationByUser: boolean, loadPlan = vi.fn(() => Promise.resolve(PLAN))) {
    const store = createAppStore(
      (cb) => {
        cb();
      },
      null,
      {
        presetId: null,
        scenario: {
          plot: SQUARE,
          frontageEdge: 2,
          roadWidthM: 24,
          roadWidthSource: "user",
          zoneOverride: null,
          nearStation: false,
          buildingType: "condo",
          assumptions: {},
          selectedDesign: "slab",
          showRemoved: true,
        },
        zone: { status: "known", code: "พ.5" },
        draw: { mode: "editing" },
        roadName: "Soi 1",
        roadNote: "Width set by you.",
        view: "3d",
        neighbours: "solid",
        camera: null,
        stationByUser,
        drawing: null,
      },
    );
    renderHook(() => {
      usePlotAnswers(store, SITE_OK, loadPlan);
    });
    return { store, loadPlan };
  }

  it("keeps the saved zone: nothing is re-read until a corner moves", async () => {
    const { store, loadPlan } = restored(false);
    await settle(300);
    expect(loadPlan).toHaveBeenCalledTimes(1);
    expect(detectZone).not.toHaveBeenCalled();
    expect(stationCoversPlot).not.toHaveBeenCalled();
    expect(store.getState().zone).toEqual({ status: "known", code: "พ.5" });
  });

  it("a zone map that fails to load leaves the saved zone alone", async () => {
    const { store } = restored(
      false,
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
    await settle(300);
    expect(store.getState().zone).toEqual({ status: "known", code: "พ.5" });
  });

  it("keeps the user's road edge, width and station answer; a corner drag is re-read", async () => {
    const { store, loadPlan } = restored(true);
    await settle(300);
    expect(loadPlan).toHaveBeenCalledTimes(1);
    expect(suggestRoad).not.toHaveBeenCalled();
    let s = store.getState().scenario;
    expect([s.frontageEdge, s.roadWidthM, s.nearStation]).toEqual([2, 24, false]);
    detectZone.mockClear();
    act(() => {
      store.getState().moveCorner(0, at(-25, -20));
    });
    await settle(300);
    expect(detectZone).toHaveBeenCalledTimes(1);
    s = store.getState().scenario;
    expect([s.frontageEdge, s.roadWidthM, s.nearStation]).toEqual([2, 24, false]);
  });
});
