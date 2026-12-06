// Store + frame scheduler (research R10): one evaluate() per frame, lastValid kept on invalid.
import { describe, expect, it } from "vitest";
import { createAppStore } from "./store.ts";
import { PRESETS } from "./presets.ts";
import type { LimitRow } from "../domain/index.ts";

/** A manual frame clock: callbacks run only when the test calls flush(). */
function manualFrames() {
  let queue: (() => void)[] = [];
  return {
    request: (cb: () => void) => {
      queue.push(cb);
    },
    flush: () => {
      const q = queue;
      queue = [];
      q.forEach((cb) => {
        cb();
      });
    },
    get pending() {
      return queue.length;
    },
  };
}

const floorArea = (limits: readonly LimitRow[]) => limits.find((r) => r.key === "floor-area");

describe("app store", () => {
  it("boots on the Ratchadamri preset with its result already computed", () => {
    const store = createAppStore(manualFrames().request);
    const s = store.getState();
    expect(s.presetId).toBe("ratchadamri");
    expect(s.evaluation?.status).toBe("ok");
    expect(s.lastValid && floorArea(s.lastValid.limits)?.permitted).toBe(64_000);
  });

  it("coalesces several edits into one evaluation on the next frame", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setRoadWidth(20);
    store.getState().setRoadWidth(15);
    store.getState().setRoadWidth(12);
    expect(frames.pending).toBe(1);
    // Not recomputed until the frame runs.
    expect(floorArea(store.getState().lastValid?.limits ?? [])?.permitted).toBe(64_000);
    frames.flush();
    expect(store.getState().scenario.roadWidthM).toBe(12);
    expect(floorArea(store.getState().lastValid?.limits ?? [])?.permitted).toBe(30_000);
  });

  it("keeps lastValid when the input becomes invalid, and exposes the issue", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setRoadWidth(null);
    frames.flush();
    const s = store.getState();
    expect(s.evaluation?.status).toBe("invalid");
    expect(s.lastValid && floorArea(s.lastValid.limits)?.permitted).toBe(64_000);
  });

  it("clamps the road stepper to whole metres in 1–200", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setRoadWidth(0);
    expect(store.getState().scenario.roadWidthM).toBe(1);
    store.getState().setRoadWidth(12.6);
    expect(store.getState().scenario.roadWidthM).toBe(13);
    store.getState().setRoadWidth(999);
    expect(store.getState().scenario.roadWidthM).toBe(200);
  });

  it("switching preset loads its plot, road width and building type", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setPreset("narrow-soi");
    frames.flush();
    const s = store.getState();
    expect(s.scenario.roadWidthM).toBe(8);
    expect(s.scenario.buildingType).toBe("condo");
    expect(s.lastValid?.plot.areaM2).toBeCloseTo(2_000, 0);
  });
});

describe("presets (FR-002)", () => {
  it("has the benchmark, a narrow-road plot and a non-rectangular plot", () => {
    expect(PRESETS.map((p) => p.id)).toEqual(["ratchadamri", "narrow-soi", "l-shaped"]);
    expect(PRESETS[2]?.plot.length).toBe(6);
  });
});
