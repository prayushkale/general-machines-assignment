// Store + frame scheduler (research R10): one evaluate() per frame, lastValid kept on invalid.
import { describe, expect, it } from "vitest";
import { createAppStore, evaluateScenario, type AppState } from "./store.ts";
import { PRESETS, parsePresets } from "./presets.ts";
import { bestDesign, type Evaluation, type LimitRow } from "../domain/index.ts";
import type { EvaluationJob, Evaluator } from "../workers/evaluator.ts";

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

/** Runs frames until none is left: "Recommend one" (the example's type) takes five. */
function settle(frames: ReturnType<typeof manualFrames>) {
  while (frames.pending > 0) frames.flush();
}

const floorArea = (limits: readonly LimitRow[]) => limits.find((r) => r.key === "floor-area");

describe("app store", () => {
  it("boots empty: no plot, no preset, no result, map in Plan (PK-57 AC1)", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    const s = store.getState();
    expect(s.presetId).toBeNull();
    expect(s.scenario.plot).toEqual([]);
    expect(s.draw.mode).toBe("idle");
    expect(s.evaluation).toBeNull();
    expect(s.lastValid).toBeNull();
    expect(s.lastValidInput).toBeNull();
    expect(frames.pending).toBe(0);
  });

  it("the Ratchadamri example loads from an empty start (PK-57 AC2)", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setPreset("ratchadamri");
    settle(frames);
    const s = store.getState();
    expect(s.presetId).toBe("ratchadamri");
    expect(s.scenario.roadWidthM).toBe(30);
    expect(s.scenario.buildingType).toBe("recommend");
    expect(s.lastValidInput?.presetId).toBe("ratchadamri");
    expect(s.lastValid && floorArea(s.lastValid.limits)?.permitted).toBe(64_000);
  });

  it("with no plot, settings evaluate nothing: no plot errors before there is a plot (Stage 9)", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setBuildingType("condo");
    store.getState().setNearStation(true);
    frames.flush();
    expect(store.getState().evaluation).toBeNull();
    store.getState().setBuildingType("recommend");
    frames.flush();
    expect(store.getState().evaluation).toBeNull();
    expect(store.getState().comparing).toBe(false);
    // The kept settings apply to the next plot.
    store.getState().setPreset("ratchadamri");
    settle(frames);
    expect(store.getState().evaluation?.status).toBe("ok");
  });

  it("can boot on the Ratchadamri preset with its result already computed", () => {
    const store = createAppStore(manualFrames().request, "ratchadamri");
    const s = store.getState();
    expect(s.presetId).toBe("ratchadamri");
    expect(s.evaluation?.status).toBe("ok");
    expect(s.lastValid && floorArea(s.lastValid.limits)?.permitted).toBe(64_000);
  });

  it("coalesces several edits into one evaluation on the next frame", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    // One type, so one frame evaluates it ("Recommend one" takes a frame per type).
    store.getState().setBuildingType("hotel-retail");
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
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setRoadWidth(null);
    frames.flush();
    const s = store.getState();
    expect(s.evaluation?.status).toBe("invalid");
    expect(s.lastValid && floorArea(s.lastValid.limits)?.permitted).toBe(64_000);
  });

  it("clamps the road stepper to whole metres in 1–200", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setRoadWidth(0);
    expect(store.getState().scenario.roadWidthM).toBe(1);
    store.getState().setRoadWidth(12.6);
    expect(store.getState().scenario.roadWidthM).toBe(13);
    store.getState().setRoadWidth(999);
    expect(store.getState().scenario.roadWidthM).toBe(200);
  });

  it("moves lastValidInput with lastValid, not with the scenario (no old envelope at a new place)", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setPreset("ratchadamri");
    // The scenario has moved; the shown result and its place have not, until the frame runs.
    expect(store.getState().scenario.plot.length).toBe(4);
    expect(store.getState().lastValidInput).toBeNull();
    settle(frames);
    const s = store.getState();
    const shown = s.lastValidInput;
    expect(shown?.presetId).toBe("ratchadamri");
    expect(shown?.plot).toBe(s.scenario.plot);
    // An invalid input keeps both.
    s.setRoadWidth(null);
    frames.flush();
    expect(store.getState().lastValidInput).toBe(shown);
  });
});

describe("Recommend one, a type per frame (G11 as revised, US3-4)", () => {
  const flushAll = (frames: ReturnType<typeof manualFrames>) => {
    let n = 0;
    while (frames.pending > 0) {
      frames.flush();
      n++;
    }
    return n;
  };

  it("evaluates the five types over five frames, then shows the pick", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    const before = store.getState().evaluation;
    store.getState().setBuildingType("recommend");
    frames.flush();
    // Still comparing: the previous result stays on screen, marked as comparing.
    expect(store.getState().comparing).toBe(true);
    expect(store.getState().evaluation).toBe(before);
    expect(flushAll(frames)).toBe(4);
    const s = store.getState();
    expect(s.comparing).toBe(false);
    if (s.evaluation?.status !== "ok") throw new Error("expected ok");
    expect(s.evaluation.recommendation?.type).not.toBeNull();
    expect(s.evaluation.recommendation?.reason).toMatch(
      /^All five types reach the same floor area, 64,000 m²; .+ leaves the most for uses after parking/,
    );
    expect(s.lastValid).toBe(s.evaluation);
  });

  it("a new input during the comparison restarts it, never mixing two scenarios", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setBuildingType("recommend");
    frames.flush();
    frames.flush();
    store.getState().setRoadWidth(12);
    flushAll(frames);
    const s = store.getState();
    if (s.evaluation?.status !== "ok") throw new Error("expected ok");
    expect(s.evaluation.recommendation?.floorAreaM2).toBeCloseTo(30_000, 0);
    expect(floorArea(s.evaluation.limits)?.permitted).toBe(30_000);
    expect(s.comparing).toBe(false);
  });

  it("Draw a plot during the comparison drops it; Cancel starts it again", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setBuildingType("recommend");
    frames.flush();
    store.getState().startDrawing();
    flushAll(frames);
    expect(store.getState().evaluation).toBeNull();
    expect(store.getState().comparing).toBe(false);
    store.getState().cancelDrawing();
    flushAll(frames);
    const e = store.getState().evaluation;
    expect(e?.status === "ok" && e.recommendation?.type).toBeTruthy();
    expect(store.getState().comparing).toBe(false);
  });

  it("stops at once on invalid input", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setBuildingType("recommend");
    store.getState().setRoadWidth(null);
    expect(flushAll(frames)).toBe(1);
    expect(store.getState().evaluation?.status).toBe("invalid");
    expect(store.getState().comparing).toBe(false);
  });

  it("a single type is one frame, with no recommendation", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setBuildingType("condo");
    expect(flushAll(frames)).toBe(1);
    const e = store.getState().evaluation;
    expect(e?.status === "ok" && e.recommendation).toBeUndefined();
  });
});

describe("editable assumptions (US3-5, FR-052)", () => {
  const units = (store: ReturnType<typeof createAppStore>) => {
    const e = store.getState().evaluation;
    return e?.status === "ok" ? e.designs.map((d) => d.units ?? 0) : [];
  };

  it("applies an in-range edit on the next frame", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setBuildingType("condo");
    frames.flush();
    const before = units(store);
    expect(store.getState().setAssumptions({ condoUnitM2: 90 })).toEqual([]);
    frames.flush();
    expect(store.getState().scenario.assumptions).toEqual({ condoUnitM2: 90 });
    const after = units(store);
    expect(after.every((u, i) => u < (before[i] ?? 0))).toBe(true);
  });

  it("rejects an out-of-range edit in place: the issue comes back, nothing changes", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    const scenario = store.getState().scenario;
    const issues = store.getState().setAssumptions({ efficiency: 0 });
    expect(issues.map((i) => [i.code, i.field])).toEqual([
      ["ASSUMPTION_OUT_OF_RANGE", "efficiency"],
    ]);
    expect(issues[0]?.message).toContain("40–95 %");
    expect(store.getState().scenario).toBe(scenario);
    expect(frames.pending).toBe(0);
  });

  it("checks the merged values: a floor-to-floor edit keeps the other heights", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store
      .getState()
      .setAssumptions({ f2f: { residential: 3, hotel: 3.5, office: 4, retail: 4.5, parking: 3 } });
    expect(store.getState().scenario.assumptions.f2f?.hotel).toBe(3.5);
    expect(
      store
        .getState()
        .setAssumptions({ f2f: { residential: 3, hotel: 9, office: 4, retail: 4.5, parking: 3 } }),
    ).toHaveLength(1);
    expect(store.getState().scenario.assumptions.f2f?.hotel).toBe(3.5);
  });

  it("resets to the defaults", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setAssumptions({ basementLevels: 0 });
    store.getState().resetAssumptions();
    expect(store.getState().scenario.assumptions).toEqual({});
    expect(frames.pending).toBe(1);
  });
});

describe("presets (FR-002)", () => {
  it("has only the Ratchadamri benchmark (PK-57 AC3)", () => {
    expect(PRESETS.map((p) => p.id)).toEqual(["ratchadamri"]);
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
    nearStation: false,
    stationNote: "",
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
    ["a missing station answer (PK-85)", { nearStation: undefined }],
    ["a text station answer (PK-85)", { nearStation: "true" }],
    ["a missing station note (PK-85)", { stationNote: undefined }],
  ])("rejects %s, naming the preset", (_label, patch) => {
    expect(() => parsePresets([{ ...good, ...patch }])).toThrow(/preset "p1"/);
  });

  it("rejects a file that is not a list", () => {
    expect(() => parsePresets({})).toThrow(/presets\.json/);
  });

  it("refuses an unknown preset id instead of loading the benchmark", () => {
    const store = createAppStore(manualFrames().request, "ratchadamri");
    expect(() => {
      store.getState().setPreset("no-such-plot");
    }).toThrow(/no-such-plot/);
  });
});

describe("Plan / 3D lives in the store (PK-58: persisted with the session)", () => {
  const now = (cb: () => void) => {
    cb();
  };

  it("starts in Plan with no plot and in 3D on the example", () => {
    expect(createAppStore(now).getState().view).toBe("plan");
    expect(createAppStore(now, "ratchadamri").getState().view).toBe("3d");
  });

  it("drawing, clearing and a searched place go to Plan; the example goes to 3D", () => {
    const store = createAppStore(now);
    store.getState().setPreset("ratchadamri");
    expect(store.getState().view).toBe("3d");
    store.getState().startDrawing();
    expect(store.getState().view).toBe("plan");
    // Cancel restores the example, shown in 3D.
    store.getState().cancelDrawing();
    expect(store.getState().view).toBe("3d");
    store.getState().goTo([100.5, 13.7]);
    expect(store.getState().view).toBe("plan");
    store.getState().setView("3d");
    store.getState().clearPlot();
    expect(store.getState().view).toBe("plan");
  });

  it("neighbours and camera are plain settings", () => {
    const store = createAppStore(now);
    expect(store.getState().neighbours).toBe("solid");
    expect(store.getState().camera).toBeNull();
    store.getState().setNeighbours("off");
    const camera = { center: [100.5, 13.7] as const, zoom: 16, bearing: 10, pitch: 40 };
    store.getState().setCamera(camera);
    expect(store.getState().neighbours).toBe("off");
    expect(store.getState().camera).toEqual(camera);
  });
});

// PK-101 (spec 004 §S2): "Recommend one" is the default, and the design card shown is the one with
// the most legal floor area (ties: most use area after parking, as recommend.ts), until the user
// picks a card on this plot. On the example at 30 m all three designs reach 64,000 m² and Stepped
// leaves the most for uses; at 12 m the Slab allows the most floor area.
describe('"Recommend one" by default, with the winning design card (PK-101)', () => {
  const example = () => PRESETS.find((p) => p.id === "ratchadamri");

  it("AC1: a first visit starts on Recommend one, so drawn and adopted plots get it", () => {
    expect(createAppStore(manualFrames().request).getState().scenario.buildingType).toBe(
      "recommend",
    );
  });

  it("AC1: the Ratchadamri example is Recommend one", () => {
    expect(example()?.buildingType).toBe("recommend");
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setPreset("ratchadamri");
    settle(frames);
    const e = store.getState().evaluation;
    expect(store.getState().scenario.buildingType).toBe("recommend");
    expect(e?.status === "ok" && e.recommendation?.type).toBeTruthy();
  });

  it("AC2: loading the example selects the design with the most floor area (tie → use area)", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request);
    store.getState().setPreset("ratchadamri");
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
  });

  it("AC2: booting on the example selects it too", () => {
    const store = createAppStore(manualFrames().request, "ratchadamri");
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
  });

  it("AC2: until the user picks a card, a what-if follows the winning design", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setRoadWidth(12);
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("slab");
  });

  it("AC2: a single building type also gets its own winning design", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setBuildingType("condo");
    store.getState().setRoadWidth(12);
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("slab");
  });

  it("AC3: a card the user clicked stays through road-width and assumption what-ifs", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setSelectedDesign("podium-tower");
    store.getState().setRoadWidth(12);
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("podium-tower");
    expect(store.getState().setAssumptions({ efficiency: 0.7 })).toEqual([]);
    store.getState().setBuildingType("condo");
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("podium-tower");
  });

  it("AC3: the pick belongs to its plot: an adopted plot gets its own winning design", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setSelectedDesign("podium-tower");
    store.getState().adoptPlot(example()?.plot ?? []);
    const plot = store.getState().scenario.plot;
    store.getState().applySiteAnswers({
      plot,
      zone: { status: "known", code: "พ.5" },
      frontageEdge: 3,
      prefill: { roadWidthM: 12, source: "user", note: "" },
    });
    settle(frames);
    expect(store.getState().evaluation?.status).toBe("ok");
    expect(store.getState().scenario.selectedDesign).toBe("slab");
  });

  it("AC3: loading the example again starts from its winning design", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setSelectedDesign("slab");
    store.getState().setPreset("ratchadamri");
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
  });

  it("a restored session keeps the card it was saved with", () => {
    const saved = createAppStore(manualFrames().request, "ratchadamri").getState();
    const store = createAppStore(manualFrames().request, null, {
      drawing: null,
      presetId: saved.presetId,
      scenario: { ...saved.scenario, selectedDesign: "slab" },
      zone: saved.zone,
      draw: saved.draw,
      roadName: saved.roadName,
      roadNote: saved.roadNote,
      view: saved.view,
      neighbours: saved.neighbours,
      camera: saved.camera,
      stationByUser: saved.stationByUser,
    });
    expect(store.getState().scenario.selectedDesign).toBe("slab");
  });

  it("C1 (Stage 9): a card clicked while Recommend one is comparing stays when it finishes", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    store.getState().setRoadWidth(20);
    frames.flush(); // one of five types evaluated: the comparison is still running
    store.getState().setSelectedDesign("podium-tower");
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("podium-tower");
  });

  it("C1 (Stage 9): a card clicked while a worker evaluates one type stays when it answers", () => {
    const jobs: { job: EvaluationJob; done: (e: Evaluation | null) => void }[] = [];
    const evaluator: Evaluator = {
      offThread: true,
      evaluate: (job, done) => {
        jobs.push({ job, done });
      },
    };
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri", null, evaluator);
    store.getState().setBuildingType("condo");
    store.getState().setRoadWidth(12);
    settle(frames);
    // The boot comparison was dropped by the edits; the condo job is the one that counts.
    // Not the best (Slab at 12 m), and not the card shown before (no result yet off-thread).
    store.getState().setSelectedDesign("stepped");
    for (const { job, done } of jobs.splice(0))
      done(evaluateScenario(job.scenario, job.zone, job.type));
    settle(frames);
    expect(store.getState().evaluation?.status).toBe("ok");
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
  });

  const restoredFrom = (
    saved: AppState,
    selectedDesign: AppState["scenario"]["selectedDesign"],
  ) => ({
    drawing: null,
    presetId: saved.presetId,
    scenario: { ...saved.scenario, selectedDesign },
    zone: saved.zone,
    draw: saved.draw,
    roadName: saved.roadName,
    roadNote: saved.roadNote,
    view: saved.view,
    neighbours: saved.neighbours,
    camera: saved.camera,
    stationByUser: saved.stationByUser,
  });

  it("I1 (Stage 9): a restored session on its best design keeps following it", () => {
    const saved = createAppStore(manualFrames().request, "ratchadamri").getState();
    const frames = manualFrames();
    const store = createAppStore(frames.request, null, restoredFrom(saved, "stepped"));
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
    store.getState().setRoadWidth(12);
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("slab");
  });

  it("I1 (Stage 9): a restored session on another card treats it as the user's pick", () => {
    const saved = createAppStore(manualFrames().request, "ratchadamri").getState();
    const frames = manualFrames();
    const store = createAppStore(frames.request, null, restoredFrom(saved, "podium-tower"));
    store.getState().setRoadWidth(12);
    settle(frames);
    expect(store.getState().scenario.selectedDesign).toBe("podium-tower");
  });

  it("I2 (Stage 9): a new plot after an undo does not inherit an older plot's pick", () => {
    const frames = manualFrames();
    const store = createAppStore(frames.request, "ratchadamri");
    const adopt = () => {
      store.getState().adoptPlot(example()?.plot ?? []);
      store.getState().applySiteAnswers({
        plot: store.getState().scenario.plot,
        zone: { status: "known", code: "พ.5" },
        frontageEdge: 3,
        prefill: { roadWidthM: 12, source: "user", note: "" },
      });
      settle(frames);
    };
    adopt(); // drawn-1
    adopt(); // drawn-2
    store.getState().setSelectedDesign("podium-tower");
    store.getState().undo(); // back to drawn-1
    store.getState().setRoadWidth(30);
    settle(frames);
    expect(store.getState().lastValidInput?.placeKey).toBe("drawn-1");
    expect(store.getState().scenario.selectedDesign).toBe("stepped");
    adopt(); // a new plot, numbered drawn-2 again: its own best design, not the old pick
    expect(store.getState().scenario.selectedDesign).toBe("slab");
  });

  it("bestDesign: none feasible → null; a floor-area tie goes to the most use area", () => {
    const e = createAppStore(manualFrames().request, "ratchadamri").getState().evaluation;
    if (e?.status !== "ok") throw new Error("the example did not evaluate");
    expect(bestDesign(e.designs)?.typology).toBe("stepped");
    expect(bestDesign(e.designs.map((d) => ({ ...d, feasible: false })))).toBeNull();
    expect(bestDesign([])).toBeNull();
  });
});
