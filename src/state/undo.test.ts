// PK-60: undo / redo of the plot shape in the store. History covers add corner, drag corner,
// parallelogram completion, confirm and clear (AC1); settings are not in it (AC3).
import { describe, expect, it } from "vitest";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { createAppStore, type AppStore } from "./store.ts";

const now = (cb: () => void) => {
  cb();
};
const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];

function drawing(): AppStore {
  const store = createAppStore(now);
  store.getState().startDrawing();
  return store;
}

function confirmed(corners: readonly LngLat[] = SQUARE): AppStore {
  const store = drawing();
  for (const c of corners) store.getState().addCorner(c);
  store.getState().confirmDrawing();
  store.getState().applySiteAnswers({
    plot: store.getState().scenario.plot,
    zone: { status: "known", code: "พ.5" },
    frontageEdge: 1,
    roadName: "Near Road",
    prefill: { roadWidthM: 20, source: "user", note: "Width set by you." },
  });
  return store;
}

const corners = (store: AppStore) => {
  const { draw } = store.getState();
  return draw.mode === "drawing" ? draw.corners : null;
};

describe("undo / redo while drawing", () => {
  it("nothing to undo or redo on a first visit", () => {
    const s = createAppStore(now).getState();
    expect(s.canUndo).toBe(false);
    expect(s.canRedo).toBe(false);
  });

  it("undo removes the last corner, redo puts it back", () => {
    const store = drawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
    expect(store.getState().canUndo).toBe(true);
    store.getState().undo();
    expect(corners(store)).toEqual([SQUARE[0]]);
    expect(store.getState().canRedo).toBe(true);
    store.getState().redo();
    expect(corners(store)).toEqual([SQUARE[0], SQUARE[1]]);
    expect(store.getState().canRedo).toBe(false);
  });

  it("a corner ignored as a double-click adds no history step", () => {
    const store = drawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().undo();
    expect(corners(store)).toEqual([]);
  });

  it("a new corner after an undo clears redo", () => {
    const store = drawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
    store.getState().undo();
    store.getState().addCorner(SQUARE[2] as LngLat);
    expect(store.getState().canRedo).toBe(false);
    expect(corners(store)).toEqual([SQUARE[0], SQUARE[2]]);
  });

  it("keeps at most 50 steps", () => {
    const store = drawing();
    for (let i = 0; i < 60; i++) store.getState().addCorner(at(i * 2, (i % 2) * 3));
    let undos = 0;
    while (store.getState().canUndo) {
      store.getState().undo();
      undos += 1;
    }
    expect(undos).toBe(50);
    expect(corners(store)).toHaveLength(10);
  });
});

describe("undo / redo of confirm, parallelogram, drag and clear", () => {
  it("undo of confirm goes back to drawing with the same corners; redo confirms again", () => {
    const store = confirmed();
    const plot = store.getState().scenario.plot;
    store.getState().undo();
    expect(store.getState().draw.mode).toBe("drawing");
    expect(corners(store)).toEqual(SQUARE);
    expect(store.getState().scenario.plot).toEqual([]);
    expect(store.getState().evaluation).toBeNull();
    store.getState().redo();
    const s = store.getState();
    expect(s.draw.mode).toBe("editing");
    expect(s.scenario.plot).toBe(plot);
    expect(s.zone).toEqual({ status: "known", code: "พ.5" });
    expect(s.roadName).toBe("Near Road");
    expect(s.evaluation?.status).toBe("ok");
  });

  it("undo of a parallelogram completion gives back the three corners", () => {
    const store = drawing();
    for (const c of SQUARE.slice(0, 3)) store.getState().addCorner(c);
    store.getState().confirmDrawing();
    expect(store.getState().scenario.plot).toHaveLength(4);
    store.getState().undo();
    expect(corners(store)).toEqual(SQUARE.slice(0, 3));
  });

  it("one drag gesture is one step, however many moves it makes", () => {
    const store = confirmed();
    const before = store.getState().scenario.plot;
    store.getState().beginCornerDrag();
    store.getState().moveCorner(2, at(25, 25));
    store.getState().moveCorner(2, at(30, 30));
    store.getState().endCornerDrag();
    expect(store.getState().scenario.plot[2]).toEqual(at(30, 30));
    store.getState().undo();
    expect(store.getState().scenario.plot).toBe(before);
    expect(store.getState().draw.mode).toBe("editing");
    store.getState().redo();
    expect(store.getState().scenario.plot[2]).toEqual(at(30, 30));
  });

  it("a drag that never moves adds no step", () => {
    const store = confirmed();
    store.getState().beginCornerDrag();
    store.getState().endCornerDrag();
    store.getState().undo();
    // The undo took back the confirm, not an empty drag.
    expect(store.getState().draw.mode).toBe("drawing");
  });

  it("undo of clear brings the plot back with its zone, road edge and road", () => {
    const store = confirmed();
    const plot = store.getState().scenario.plot;
    store.getState().clearPlot();
    expect(store.getState().scenario.plot).toEqual([]);
    store.getState().undo();
    const s = store.getState();
    expect(s.scenario.plot).toBe(plot);
    expect(s.draw.mode).toBe("editing");
    expect(s.zone).toEqual({ status: "known", code: "พ.5" });
    expect(s.scenario.frontageEdge).toBe(1);
    expect(s.roadName).toBe("Near Road");
    expect(s.evaluation?.status).toBe("ok");
    expect(s.lastValidInput?.plot).toBe(plot);
  });

  it("undo of 'Draw a new plot' brings the previous plot back", () => {
    const store = confirmed();
    const plot = store.getState().scenario.plot;
    store.getState().startDrawing();
    store.getState().undo();
    expect(store.getState().draw.mode).toBe("editing");
    expect(store.getState().scenario.plot).toBe(plot);
    expect(store.getState().drawingOver).toBeNull();
  });

  it("undo goes to Plan view when it returns to drawing", () => {
    const store = confirmed();
    store.getState().setView("3d");
    store.getState().undo();
    expect(store.getState().view).toBe("plan");
  });
});

describe("settings are not in the history (AC3)", () => {
  it("changing road width, building type or assumptions adds no step and is not undone", () => {
    const store = confirmed();
    store.getState().beginCornerDrag();
    store.getState().moveCorner(2, at(30, 30));
    store.getState().endCornerDrag();
    store.getState().setRoadWidth(30);
    store.getState().setBuildingType("condo");
    store.getState().setAssumptions({ efficiency: 0.6 });
    store.getState().setNearStation(true);
    store.getState().undo();
    const s = store.getState();
    // The undo took back the drag, not a setting.
    expect(s.scenario.plot).toEqual(SQUARE);
    expect(s.scenario.roadWidthM).toBe(30);
    expect(s.scenario.buildingType).toBe("condo");
    expect(s.scenario.assumptions.efficiency).toBe(0.6);
    expect(s.scenario.nearStation).toBe(true);
  });

  it("the road edge and zone override picked on this plot survive an undo of a drag", () => {
    const store = confirmed();
    store.getState().beginCornerDrag();
    store.getState().moveCorner(2, at(30, 30));
    store.getState().endCornerDrag();
    store.getState().setFrontageEdge(3);
    store.getState().setZoneOverride("พ.5");
    store.getState().undo();
    expect(store.getState().scenario.frontageEdge).toBe(3);
    expect(store.getState().scenario.zoneOverride).toBe("พ.5");
  });

  it("choosing the example and Start over reset the history", () => {
    const store = confirmed();
    store.getState().clearPlot();
    store.getState().setPreset("ratchadamri");
    expect(store.getState().canUndo).toBe(false);
    const other = confirmed();
    other.getState().startOver();
    expect(other.getState().canUndo).toBe(false);
    expect(other.getState().canRedo).toBe(false);
  });
});

describe("review fixes (Stage 9)", () => {
  it("Cancel leaves the Undo / Redo buttons matching the history", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().cancelDrawing();
    expect(store.getState().canUndo).toBe(true);
    expect(store.getState().canRedo).toBe(false);

    const other = confirmed();
    other.getState().moveCorner(2, at(30, 30));
    other.getState().undo();
    other.getState().startDrawing();
    other.getState().cancelDrawing();
    expect(other.getState().canRedo).toBe(false);
  });

  it("undo back to the example brings back its road width and results", () => {
    const store = createAppStore(now, "ratchadamri");
    const width = store.getState().scenario.roadWidthM;
    expect(store.getState().evaluation?.status).toBe("ok");
    store.getState().startDrawing();
    for (const c of SQUARE) store.getState().addCorner(c);
    store.getState().confirmDrawing();
    while (store.getState().canUndo) store.getState().undo();
    const s = store.getState();
    expect(s.presetId).toBe("ratchadamri");
    expect(s.scenario.roadWidthM).toBe(width);
    expect(s.scenario.roadWidthSource).toBe("preset");
    expect(s.evaluation?.status).toBe("ok");
  });

  it("undo back to an earlier drawn plot brings back that plot's width and station", () => {
    const store = confirmed();
    store.getState().setNearStation(true);
    store.getState().startDrawing();
    for (const c of SQUARE.slice(0, 3)) store.getState().addCorner(c);
    store.getState().confirmDrawing();
    store.getState().setRoadWidth(8);
    // Back over: Confirm, 3 corners, "Draw a new plot".
    for (let i = 0; i < 5; i++) store.getState().undo();
    expect(store.getState().scenario.plot).toEqual(SQUARE);
    const s = store.getState();
    expect(s.scenario.roadWidthM).toBe(20);
    expect(s.scenario.nearStation).toBe(true);
    expect(s.stationByUser).toBe(true);
  });

  it("undo and redo wait while a corner is being dragged", () => {
    const store = confirmed();
    store.getState().beginCornerDrag();
    store.getState().moveCorner(2, at(25, 25));
    store.getState().undo();
    store.getState().redo();
    store.getState().moveCorner(2, at(30, 30));
    store.getState().endCornerDrag();
    expect(store.getState().scenario.plot[2]).toEqual(at(30, 30));
    store.getState().undo();
    // The whole drag was one step: one undo puts the corner back.
    expect(store.getState().scenario.plot).toEqual(SQUARE);
  });
});
