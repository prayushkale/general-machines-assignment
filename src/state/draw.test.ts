// Story 6 store flow (AC1, AC2, AC4–AC7): draw corners, confirm, take the site answers, drag a
// corner, pick the road edge, override the zone, confirm an estimated width, clear the plot.
import { describe, expect, it } from "vitest";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { createAppStore, type AppStore } from "./store.ts";

/** Runs every requested frame at once. */
const now = (cb: () => void) => {
  cb();
};

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);
/** 40 m × 40 m square: edges 0 south, 1 east, 2 north, 3 west. */
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];

function drawn(corners: readonly LngLat[] = SQUARE): AppStore {
  const store = createAppStore(now);
  const s = store.getState();
  s.startDrawing();
  for (const c of corners) store.getState().addCorner(c);
  store.getState().confirmDrawing();
  return store;
}

const answers = {
  zone: { status: "known", code: "พ.5" },
  frontageEdge: 1,
  roadName: "Near Road",
  prefill: { roadWidthM: 20, source: "estimate", note: "Estimate from 4 lanes, confirm" },
  nearStation: true,
} as const;

describe("drawing a plot", () => {
  it("starting a drawing clears the result and keeps no corners yet", () => {
    const store = createAppStore(now);
    store.getState().startDrawing();
    const s = store.getState();
    expect(s.draw).toEqual({ mode: "drawing", corners: [] });
    expect(s.lastValid).toBeNull();
  });

  it("Confirm needs at least 3 corners (AC5)", () => {
    const store = createAppStore(now);
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
    store.getState().confirmDrawing();
    expect(store.getState().draw.mode).toBe("drawing");
    expect(store.getState().scenario.plot).toEqual([]);
  });

  it("undo removes the last corner; cancel restores the plot from before", () => {
    const store = createAppStore(now);
    const before = store.getState().scenario.plot;
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
    store.getState().undoCorner();
    expect(store.getState().draw).toEqual({ mode: "drawing", corners: [SQUARE[0]] });
    store.getState().cancelDrawing();
    const s = store.getState();
    expect(s.draw.mode).toBe("idle");
    expect(s.scenario.plot).toBe(before);
    expect(s.presetId).toBe("ratchadamri");
    expect(s.lastValid).not.toBeNull();
  });

  it("confirming sets a drawn plot; results wait for the road width and the zone is read", () => {
    const s = drawn().getState();
    expect(s.presetId).toBeNull();
    expect(s.draw.mode).toBe("editing");
    expect(s.scenario.plot).toEqual(SQUARE);
    expect(s.scenario.roadWidthM).toBeNull();
    expect(s.scenario.zoneOverride).toBeNull();
    expect(s.zone).toEqual({ status: "reading" });
    expect(s.evaluation?.status).toBe("invalid");
  });

  it("site answers prefill the edge, width, station and zone; an estimate waits for confirm (R5)", () => {
    const store = drawn();
    store.getState().applySiteAnswers(answers);
    let s = store.getState();
    expect(s.scenario).toMatchObject({
      frontageEdge: 1,
      roadWidthM: 20,
      roadWidthSource: "estimate",
      nearStation: true,
    });
    expect(s.roadName).toBe("Near Road");
    expect(s.roadNote).toBe("Estimate from 4 lanes, confirm");
    expect(s.evaluation?.status).toBe("invalid");

    store.getState().confirmRoadWidth();
    s = store.getState();
    expect(s.scenario.roadWidthSource).toBe("user");
    expect(s.evaluation?.status).toBe("ok");
    expect(s.lastValidInput?.presetId).toBeNull();
    // 40 m × 40 m within rounding of the projection.
    expect(s.lastValid?.plot.areaM2).toBeCloseTo(1_600, 0);
  });

  it("no width in the map data: the field stays empty and results wait (AC6)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({
      ...answers,
      prefill: { roadWidthM: null, source: "user", note: "No width" },
    });
    expect(store.getState().evaluation?.status).toBe("invalid");
    store.getState().setRoadWidth(12);
    expect(store.getState().evaluation?.status).toBe("ok");
  });

  it("dragging a corner across makes it invalid; the last valid result stays (AC4)", () => {
    const store = drawn();
    store.getState().applySiteAnswers(answers);
    store.getState().confirmRoadWidth();
    const good = store.getState().lastValid;
    // Drag the north-east corner below the south edge: edges 0 and 2 cross.
    store.getState().moveCorner(2, at(0, -40));
    const s = store.getState();
    expect(s.evaluation).toMatchObject({
      status: "invalid",
      issues: [{ code: "PLOT_SELF_INTERSECTS" }],
    });
    expect(s.lastValid).toBe(good);
  });

  it("picking another edge and overriding the zone re-evaluate", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...answers, zone: { status: "known", code: "ย.3" } });
    store.getState().confirmRoadWidth();
    let s = store.getState();
    expect(s.evaluation?.status === "ok" && s.evaluation.notices).toContain("ZONE_WHATIF");

    store.getState().setZoneOverride("พ.5");
    store.getState().setFrontageEdge(3);
    s = store.getState();
    expect(s.scenario.frontageEdge).toBe(3);
    expect(s.evaluation?.status === "ok" && s.evaluation.notices).not.toContain("ZONE_WHATIF");
  });

  it("a plot outside the plan area gets OUTSIDE_PLAN_AREA (AC7)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...answers, zone: { status: "outside" } });
    store.getState().confirmRoadWidth();
    const e = store.getState().evaluation;
    expect(e?.status === "ok" && e.notices).toContain("OUTSIDE_PLAN_AREA");
  });

  it("site answers for an older plot are ignored", () => {
    const store = drawn();
    const stale = store.getState().scenario.plot;
    store.getState().setPreset("narrow-soi");
    store.getState().applySiteAnswers({ ...answers, plot: stale });
    expect(store.getState().scenario.nearStation).toBe(false);
  });

  it("clearing the plot shows the empty state: no plot, no result", () => {
    const store = createAppStore(now);
    store.getState().clearPlot();
    const s = store.getState();
    expect(s.presetId).toBeNull();
    expect(s.scenario.plot).toEqual([]);
    expect(s.lastValid).toBeNull();
    expect(s.lastValidInput).toBeNull();
    store.getState().setPreset("ratchadamri");
    expect(store.getState().lastValid).not.toBeNull();
  });
});

it("goTo records a map target for the stage; each call is a new target (AC3)", () => {
  const store = createAppStore(now);
  store.getState().goTo([100.53, 13.72]);
  const first = store.getState().viewTarget;
  expect(first?.center).toEqual([100.53, 13.72]);
  store.getState().goTo([100.53, 13.72]);
  expect(store.getState().viewTarget).not.toBe(first);
});
