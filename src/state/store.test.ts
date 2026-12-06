// Store + frame scheduler (research R10): one evaluate() per frame, lastValid kept on invalid.
import { describe, expect, it } from "vitest";
import { createAppStore } from "./store.ts";
import { PRESETS, parsePresets } from "./presets.ts";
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

  it("moves lastValidInput with lastValid, not with the scenario (no old envelope at a new place)", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    const before = store.getState().lastValidInput;
    expect(before?.presetId).toBe("ratchadamri");
    store.getState().setPreset("l-shaped");
    // The scenario has moved; the shown result and its place have not, until the frame runs.
    expect(store.getState().lastValidInput).toBe(before);
    frames.flush();
    const s = store.getState();
    expect(s.lastValidInput?.presetId).toBe("l-shaped");
    expect(s.lastValidInput?.plot).toBe(s.scenario.plot);
    // An invalid input keeps both.
    s.setRoadWidth(null);
    frames.flush();
    expect(store.getState().lastValidInput?.presetId).toBe("l-shaped");
  });
});

describe("presets (FR-002)", () => {
  it("has the benchmark, a narrow-road plot and a non-rectangular plot", () => {
    expect(PRESETS.map((p) => p.id)).toEqual(["ratchadamri", "narrow-soi", "l-shaped"]);
    expect(PRESETS[2]?.plot.length).toBe(6);
  });
});

describe("preset validation (fail loudly, never show wrong limits)", () => {
  const good = {
    id: "p1",
    label: "P1",
    roadName: "Road",
    plot: [
      [100.54, 13.74],
      [100.541, 13.74],
      [100.541, 13.741],
    ],
    frontageEdge: 0,
    roadWidthM: 12,
    roadWidthNote: "",
    buildingType: "condo",
    zone: "พ.5",
  };

  it("accepts a well-formed preset", () => {
    expect(parsePresets([good])).toHaveLength(1);
  });

  it.each([
    ["an unknown zone", { zone: "พ.9" }],
    ["a mistyped building type", { buildingType: "hotel-retial" }],
    ["fewer than 3 corners", { plot: [[100.54, 13.74]] }],
    ["a frontage edge past the last corner", { frontageEdge: 3 }],
    ["a road width of 0", { roadWidthM: 0 }],
    ["a missing label", { label: undefined }],
  ])("rejects %s, naming the preset", (_label, patch) => {
    expect(() => parsePresets([{ ...good, ...patch }])).toThrow(/preset "p1"/);
  });

  it("rejects a file that is not a list", () => {
    expect(() => parsePresets({})).toThrow(/presets\.json/);
  });

  it("refuses an unknown preset id instead of loading the benchmark", () => {
    const store = createAppStore(manualFrames().request);
    expect(() => {
      store.getState().setPreset("no-such-plot");
    }).toThrow(/no-such-plot/);
  });
});
