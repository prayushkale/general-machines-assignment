// Story 6 store flow (AC1, AC2, AC4–AC7): draw corners, confirm, take the site answers, drag a
// corner, pick the road edge, override the zone, confirm an estimated width, clear the plot.
import { describe, expect, it } from "vitest";
import { MAX_CORNERS, plotArea, toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { createAppStore, drawingIssues, type AppStore } from "./store.ts";

/** Runs every requested frame at once. */
const now = (cb: () => void) => {
  cb();
};

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);
/** 40 m × 40 m square: edges 0 south, 1 east, 2 north, 3 west. */
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];

function drawn(corners: readonly LngLat[] = SQUARE): AppStore {
  const store = createAppStore(now, "ratchadamri");
  const s = store.getState();
  s.startDrawing();
  for (const c of corners) store.getState().addCorner(c);
  store.getState().confirmDrawing();
  return store;
}

/** The answers for the store's current plot. */
const forPlot = (store: AppStore) => ({ plot: store.getState().scenario.plot });

const answers = {
  zone: { status: "known", code: "พ.5" },
  frontageEdge: 1,
  roadName: "Near Road",
  prefill: { roadWidthM: 20, source: "estimate", note: "Estimate from 4 lanes, confirm" },
  nearStation: true,
} as const;

describe("drawing a plot", () => {
  it("starting a drawing clears the result and keeps no corners yet", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    const s = store.getState();
    expect(s.draw).toEqual({ mode: "drawing", corners: [] });
    expect(s.lastValid).toBeNull();
  });

  it("cancel keeps assumption and building-type edits made while drawing, and re-evaluates", () => {
    const store = createAppStore(now, "ratchadamri");
    const before = store.getState().lastValid;
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().setBuildingType("condo");
    expect(store.getState().setAssumptions({ efficiency: 0.6 })).toEqual([]);
    store.getState().cancelDrawing();
    const s = store.getState();
    expect(s.draw.mode).toBe("idle");
    expect(s.presetId).toBe("ratchadamri");
    expect(s.scenario.buildingType).toBe("condo");
    expect(s.scenario.assumptions.efficiency).toBe(0.6);
    expect(s.lastValid).not.toBe(before);
    expect(s.lastValid?.designs[0].units).toBeGreaterThan(0);
  });

  it("Confirm needs at least 3 corners (AC5)", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
    store.getState().confirmDrawing();
    expect(store.getState().draw.mode).toBe("drawing");
    expect(store.getState().scenario.plot).toEqual([]);
  });

  it("undo removes the last corner; cancel restores the plot from before", () => {
    const store = createAppStore(now, "ratchadamri");
    const before = store.getState().scenario.plot;
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
    store.getState().undo();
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
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers });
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
      ...forPlot(store),
      ...answers,
      prefill: { roadWidthM: null, source: "unset", note: "No width" },
    });
    expect(store.getState().evaluation?.status).toBe("invalid");
    store.getState().setRoadWidth(12);
    expect(store.getState().evaluation?.status).toBe("ok");
  });

  it("dragging a corner across makes it invalid; the last valid result stays (AC4)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers });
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

  it("picking another edge re-evaluates; overriding an unloaded zone stays a what-if (FR-054)", () => {
    const store = drawn();
    store
      .getState()
      .applySiteAnswers({ ...forPlot(store), ...answers, zone: { status: "known", code: "ย.3" } });
    store.getState().confirmRoadWidth();
    let s = store.getState();
    expect(s.evaluation?.status === "ok" && s.evaluation.notices).toContain("ZONE_WHATIF");

    store.getState().setZoneOverride("พ.5");
    store.getState().setRoadWidth(20);
    store.getState().setFrontageEdge(3);
    s = store.getState();
    expect(s.scenario.frontageEdge).toBe(3);
    // พ.5 rules on a ย.3 plot are still not the plot's own rules (Stage 9 A2).
    expect(s.evaluation?.status === "ok" && s.evaluation.notices).toContain("ZONE_WHATIF");
  });

  it("overriding the zone of a plot outside the plan area keeps OUTSIDE_PLAN_AREA (Stage 9 A2)", () => {
    const store = drawn();
    store
      .getState()
      .applySiteAnswers({ ...forPlot(store), ...answers, zone: { status: "outside" } });
    store.getState().setZoneOverride("พ.5");
    store.getState().confirmRoadWidth();
    const e = store.getState().evaluation;
    expect(e?.status === "ok" && e.notices).toContain("OUTSIDE_PLAN_AREA");
  });

  it("a plot outside the plan area gets OUTSIDE_PLAN_AREA (AC7)", () => {
    const store = drawn();
    store
      .getState()
      .applySiteAnswers({ ...forPlot(store), ...answers, zone: { status: "outside" } });
    store.getState().confirmRoadWidth();
    const e = store.getState().evaluation;
    expect(e?.status === "ok" && e.notices).toContain("OUTSIDE_PLAN_AREA");
  });

  it("site answers for an older plot are ignored (Stage 9 E1: the plot guard, not the preset)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers });
    store.getState().confirmRoadWidth();
    const stale = store.getState().scenario.plot;
    store.getState().moveCorner(2, at(25, 25));
    const before = store.getState();
    store
      .getState()
      .applySiteAnswers({ ...answers, plot: stale, zone: { status: "known", code: "ย.3" } });
    const s = store.getState();
    expect(s.presetId).toBeNull();
    expect(s.zone).toEqual({ status: "known", code: "พ.5" });
    expect(s.evaluation).toBe(before.evaluation);
  });

  it("no road nearby (edge −1) keeps edge 0; −1 is never stored (Stage 9 E7)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers, frontageEdge: -1 });
    expect(store.getState().scenario.frontageEdge).toBe(0);
  });

  it("dragging a corner onto its neighbour says two corners share a spot (Stage 9 E4)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers });
    store.getState().confirmRoadWidth();
    store.getState().moveCorner(2, SQUARE[1] as LngLat);
    expect(store.getState().evaluation).toMatchObject({
      status: "invalid",
      issues: [{ code: "PLOT_REPEATED_CORNER" }],
    });
  });

  it("a station answer after a drag does not overwrite the user's choice (Stage 9 A3)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers, nearStation: false });
    // Not touched by the user yet: a re-read after a drag still updates it.
    store.getState().moveCorner(2, at(21, 21));
    store.getState().applySiteAnswers({ ...forPlot(store), nearStation: true });
    expect(store.getState().scenario.nearStation).toBe(true);
    store.getState().setNearStation(false);
    store.getState().moveCorner(2, at(22, 22));
    store.getState().applySiteAnswers({ ...forPlot(store), nearStation: true });
    expect(store.getState().scenario.nearStation).toBe(false);
  });

  it("results wait while the zone is being read, unless the user set the zone (Stage 9 A4)", () => {
    const store = drawn();
    store.getState().setRoadWidth(20);
    let s = store.getState();
    expect(s.zone.status).toBe("reading");
    expect(s.evaluation).toMatchObject({ status: "invalid", issues: [{ code: "ZONE_READING" }] });
    store.getState().setZoneOverride("พ.5");
    s = store.getState();
    expect(s.evaluation?.status === "ok" && s.evaluation.notices).toContain("ZONE_WHATIF");
  });

  it("an unconfirmed estimate asks to confirm it, not to enter a width (Stage 9 nit)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers });
    expect(store.getState().evaluation).toMatchObject({
      status: "invalid",
      issues: [{ code: "ROAD_WIDTH_UNCONFIRMED", message: "Confirm the estimated road width" }],
    });
  });

  it("a confirmed plot has no width source until someone sets one (Stage 9 nit)", () => {
    expect(drawn().getState().scenario.roadWidthSource).toBe("unset");
  });

  it("picking another edge of a drawn plot forgets the old road's name (Stage 9 B5)", () => {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers });
    store.getState().setFrontageEdge(1);
    expect(store.getState().roadName).toBe("Near Road");
    store.getState().setFrontageEdge(2);
    expect(store.getState().roadName).toBeNull();
    expect(store.getState().roadNote).toBe("Set the width for this road");
  });

  it("a click on the previous corner (a double-click) adds no corner (Stage 9 B2)", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    store.getState().addCorner(at(0, 0));
    store.getState().addCorner(at(0.3, 0));
    store.getState().addCorner(at(10, 0));
    expect(store.getState().draw).toEqual({ mode: "drawing", corners: [at(0, 0), at(10, 0)] });
  });

  it(`no more than ${String(MAX_CORNERS)} corners can be placed (Stage 9 B2)`, () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    for (let i = 0; i <= MAX_CORNERS; i++) {
      const a = (i / (MAX_CORNERS + 1)) * 2 * Math.PI;
      store.getState().addCorner(at(40 * Math.cos(a), 40 * Math.sin(a)));
    }
    const { draw } = store.getState();
    expect(draw.mode === "drawing" && draw.corners.length).toBe(MAX_CORNERS);
    // Exactly the limit is a valid plot (data-model.md: 3–100 corners).
    expect(draw.mode === "drawing" && drawingIssues(draw.corners)).toEqual([]);
  });

  it("three corners on one line cannot be confirmed (Stage 9 B3)", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    for (const c of [at(0, 0), at(10, 0), at(20, 0)]) store.getState().addCorner(c);
    const { draw } = store.getState();
    expect(draw.mode === "drawing" && drawingIssues(draw.corners).map((i) => i.code)).toEqual([
      "PLOT_ZERO_AREA",
    ]);
    store.getState().confirmDrawing();
    expect(store.getState().draw.mode).toBe("drawing");
  });

  it("three corners + Confirm make a 4-corner parallelogram plot (PK-59 AC2)", () => {
    const store = drawn([at(-20, -20), at(20, -20), at(20, 20)]);
    const { plot } = store.getState().scenario;
    expect(store.getState().draw.mode).toBe("editing");
    expect(plot).toHaveLength(4);
    expect(plotArea(plot).m2).toBeCloseTo(1600, 3);
  });

  it("a 4th corner replaces the preview: Confirm keeps the clicked corner (PK-59 AC2)", () => {
    const store = drawn([at(-20, -20), at(20, -20), at(20, 20), at(-30, 25)]);
    const { plot } = store.getState().scenario;
    expect(plot).toHaveLength(4);
    expect(plot[3]).toEqual(at(-30, 25));
  });

  it("Cancel does not fly back to a place searched before drawing (Stage 9 B4)", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().goTo([100.5, 13.7]);
    store.getState().startDrawing();
    store.getState().goTo([100.6, 13.8]);
    const target = store.getState().viewTarget;
    store.getState().cancelDrawing();
    expect(store.getState().viewTarget).toBe(target);
  });

  it("clearing the plot shows the empty state: no plot, no result", () => {
    const store = createAppStore(now, "ratchadamri");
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
  const store = createAppStore(now, "ratchadamri");
  store.getState().goTo([100.53, 13.72]);
  const first = store.getState().viewTarget;
  expect(first?.center).toEqual([100.53, 13.72]);
  store.getState().goTo([100.53, 13.72]);
  expect(store.getState().viewTarget).not.toBe(first);
});

describe("using an empty lot as the plot (PK-64 §S10 AC2)", () => {
  const TRIANGLE = [at(-20, -20), at(20, -20), at(-20, 20)];

  it("makes the lot's corners the plot, ready to edit, and reads the zone and road", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().setView("3d");
    store.getState().adoptPlot(TRIANGLE);
    const s = store.getState();
    expect(s.presetId).toBeNull();
    // A triangle stays a triangle: no parallelogram for a lot.
    expect(s.scenario.plot).toEqual(TRIANGLE);
    expect(s.draw.mode).toBe("editing");
    expect(s.zone.status).toBe("reading");
    expect(s.roadName).toBeNull();
    expect(s.scenario.roadWidthM).toBeNull();
    expect(s.scenario.frontageEdge).toBe(0);
    expect(s.view).toBe("plan");
  });

  it("is one undo step back to the place before", () => {
    const store = drawn();
    const before = store.getState().scenario.plot;
    store.getState().adoptPlot(TRIANGLE);
    store.getState().undo();
    expect(store.getState().scenario.plot).toEqual(before);
    store.getState().redo();
    expect(store.getState().scenario.plot).toEqual(TRIANGLE);
  });

  it("ends a drawing in progress", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    store.getState().addCorner(at(0, 0));
    store.getState().adoptPlot(SQUARE);
    expect(store.getState().draw.mode).toBe("editing");
    expect(store.getState().drawingOver).toBeNull();
    expect(store.getState().scenario.plot).toEqual(SQUARE);
  });

  it(`ignores fewer than 3 or more than ${String(MAX_CORNERS)} corners`, () => {
    const store = createAppStore(now, "ratchadamri");
    const before = store.getState().scenario.plot;
    store.getState().adoptPlot(SQUARE.slice(0, 2));
    store.getState().adoptPlot(Array.from({ length: MAX_CORNERS + 1 }, (_, i) => at(i, i % 2)));
    expect(store.getState().scenario.plot).toEqual(before);
  });
});

// PK-51: a corner added mid-edge, or removed; the road edge stays the same road edge.
describe("inserting and removing corners (PK-51)", () => {
  /** A drawn square with its site answers in and its width confirmed: a valid result. */
  function evaluated(): AppStore {
    const store = drawn();
    store.getState().applySiteAnswers({ ...forPlot(store), ...answers, frontageEdge: 0 });
    store.getState().confirmRoadWidth();
    return store;
  }
  const circle = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      at(30 * Math.cos((2 * Math.PI * i) / n), 30 * Math.sin((2 * Math.PI * i) / n)),
    );

  it("a corner inserted on an edge goes between that edge's two corners (AC1)", () => {
    const store = drawn();
    const mid = at(25, 0);
    store.getState().insertCorner(1, mid);
    expect(store.getState().scenario.plot).toEqual([
      SQUARE[0],
      SQUARE[1],
      mid,
      SQUARE[2],
      SQUARE[3],
    ]);
  });

  it("the inserted corner drags like the others (AC1)", () => {
    const store = drawn();
    store.getState().insertCorner(1, at(20, 0));
    store.getState().moveCorner(2, at(30, 0));
    expect(store.getState().scenario.plot[2]).toEqual(at(30, 0));
  });

  it("an insert before the road edge keeps it on the same road edge", () => {
    const store = drawn();
    store.getState().setFrontageEdge(2);
    store.getState().insertCorner(0, at(0, -25));
    expect(store.getState().scenario.frontageEdge).toBe(3);
    store.getState().insertCorner(4, at(-25, 0));
    expect(store.getState().scenario.frontageEdge).toBe(3);
  });

  it("an insert on the road edge keeps its first half as the road edge", () => {
    const store = drawn();
    store.getState().setFrontageEdge(2);
    store.getState().insertCorner(2, at(0, 25));
    expect(store.getState().scenario.frontageEdge).toBe(2);
  });

  it(`never makes more than ${String(MAX_CORNERS)} corners (AC1)`, () => {
    const store = drawn();
    store.getState().adoptPlot(circle(MAX_CORNERS));
    store.getState().insertCorner(0, at(0, 0));
    expect(store.getState().scenario.plot).toHaveLength(MAX_CORNERS);
  });

  it("inserts and removes only while editing a drawn plot", () => {
    const store = createAppStore(now, "ratchadamri");
    const before = store.getState().scenario.plot;
    store.getState().insertCorner(0, at(0, 0));
    store.getState().removeCorner(0);
    expect(store.getState().scenario.plot).toBe(before);
    store.getState().startDrawing();
    for (const c of SQUARE) store.getState().addCorner(c);
    store.getState().removeCorner(0);
    store.getState().insertCorner(0, at(0, -25));
    expect(store.getState().draw).toEqual({ mode: "drawing", corners: SQUARE });
  });

  it("removes a corner, but never below 3 corners (AC3)", () => {
    const store = drawn();
    store.getState().removeCorner(1);
    expect(store.getState().scenario.plot).toEqual([SQUARE[0], SQUARE[2], SQUARE[3]]);
    store.getState().removeCorner(0);
    expect(store.getState().scenario.plot).toHaveLength(3);
    store.getState().removeCorner(7);
    expect(store.getState().scenario.plot).toHaveLength(3);
  });

  it("a removal keeps the road edge on the same road edge, or on the merged edge", () => {
    const after = (edge: number, remove: number) => {
      const store = drawn();
      store.getState().setFrontageEdge(edge);
      store.getState().removeCorner(remove);
      return store.getState().scenario.frontageEdge;
    };
    expect(after(3, 1)).toBe(2); // west edge, after the removed corner
    expect(after(0, 2)).toBe(0); // south edge, before it
    expect(after(0, 1)).toBe(0); // south edge ends at corner 1: the merged edge 0→2
    expect(after(1, 1)).toBe(0); // east edge starts at corner 1: the merged edge 0→2
    expect(after(3, 0)).toBe(2); // west edge ends at corner 0: the merged edge 3→1
    expect(after(0, 0)).toBe(2); // south edge starts at corner 0: the merged edge 3→1
  });

  it("each insert and each removal is one undo step (PK-60)", () => {
    const store = drawn();
    store.getState().insertCorner(0, at(0, -25));
    store.getState().removeCorner(3);
    store.getState().undo();
    expect(store.getState().scenario.plot).toHaveLength(5);
    store.getState().undo();
    expect(store.getState().scenario.plot).toEqual(SQUARE);
    store.getState().redo();
    expect(store.getState().scenario.plot).toHaveLength(5);
  });

  it("dragging out a mid-edge corner is one undo step: the insert and its moves", () => {
    const store = drawn();
    store.getState().beginCornerDrag();
    store.getState().insertCorner(0, at(0, -20));
    store.getState().moveCorner(1, at(0, -24));
    store.getState().moveCorner(1, at(0, -28));
    store.getState().endCornerDrag();
    expect(store.getState().scenario.plot[1]).toEqual(at(0, -28));
    store.getState().undo();
    expect(store.getState().scenario.plot).toEqual(SQUARE);
  });

  it("a drag that snaps onto a corner and merges is one undo step (AC2)", () => {
    const store = drawn();
    store.getState().beginCornerDrag();
    store.getState().moveCorner(2, SQUARE[1] as LngLat);
    store.getState().removeCorner(2);
    store.getState().endCornerDrag();
    expect(store.getState().scenario.plot).toEqual([SQUARE[0], SQUARE[1], SQUARE[3]]);
    store.getState().undo();
    expect(store.getState().scenario.plot).toEqual(SQUARE);
  });

  it("an insert that makes edges cross keeps the last valid result (AC4)", () => {
    const store = evaluated();
    const valid = store.getState().lastValid;
    expect(valid).not.toBeNull();
    store.getState().insertCorner(0, at(0, 30));
    const s = store.getState();
    expect(s.evaluation).toMatchObject({
      status: "invalid",
      issues: [{ code: "PLOT_SELF_INTERSECTS", message: "Plot edges cross; drag a corner to fix" }],
    });
    expect(s.lastValid).toBe(valid);
  });
});
