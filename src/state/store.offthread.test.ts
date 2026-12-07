// PK-93: a 100-corner jagged plot took about 2 s to evaluate on the main thread, freezing the
// tab at boot (saved session, share link) and for about 0.4 s per building type afterwards. With
// an off-thread evaluator the store never evaluates on the main thread: it hands each job over
// and shows the answer when it comes back, ignoring answers for inputs that have since changed.
import { describe, expect, it, vi } from "vitest";
import type { Evaluation, LngLat } from "../domain/index.ts";
import type { EvaluationJob, Evaluator } from "../workers/evaluator.ts";
import { restoredState, snapshot } from "./session.ts";
import { createAppStore, evaluateScenario, type AppState } from "./store.ts";

/** Runs nothing by itself: the test steps the frames and answers the jobs. */
function manual() {
  const frames: (() => void)[] = [];
  const jobs: { job: EvaluationJob; done: (e: Evaluation | null) => void }[] = [];
  const evaluator: Evaluator = {
    offThread: true,
    evaluate: (job, done) => {
      jobs.push({ job, done });
    },
  };
  const requestFrame = (cb: () => void) => {
    frames.push(cb);
  };
  /** Steps frames and answers jobs (really evaluating them) until nothing is left. */
  const drain = () => {
    while (frames.length > 0 || jobs.length > 0) {
      frames.shift()?.();
      const next = jobs.shift();
      if (next) next.done(evaluateScenario(next.job.scenario, next.job.zone, next.job.type));
    }
  };
  return { frames, jobs, evaluator, requestFrame, drain };
}

const now = (cb: () => void) => {
  cb();
};
const example = createAppStore(now, "ratchadamri").getState();

/** 100 corners alternating between two radii around the example's plot: the PK-93 star. */
function star(): LngLat[] {
  const [cx, cy] = example.scenario.plot[0] as LngLat;
  return Array.from({ length: 100 }, (_, i) => {
    const a = (2 * Math.PI * i) / 100;
    const r = (i % 2 ? 0.3 : 1) * 0.005;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as LngLat;
  });
}

const restoredOn = (plot: LngLat[], buildingType: AppState["scenario"]["buildingType"]) => {
  const saved = snapshot(example);
  return restoredState({
    ...saved,
    plot: plot.map(([x, y]): [number, number] => [x, y]),
    frontageEdge: 0,
    buildingType,
  });
};

// The jagged plot is evaluated twice (off-thread jobs, then the synchronous boot to compare).
describe("off-thread evaluation (PK-93)", { timeout: 60_000 }, () => {
  it("boots a saved jagged plot without evaluating it on the main thread", () => {
    const m = manual();
    const restored = restoredOn(star(), "recommend");
    const store = createAppStore(m.requestFrame, null, restored, m.evaluator);
    // Nothing evaluated yet: the store came back at once, saying it is comparing.
    expect(store.getState().evaluation).toBeNull();
    expect(store.getState().comparing).toBe(true);
    expect(store.getState().scenario.plot).toHaveLength(100);
    m.drain();
    const sync = createAppStore(now, null, restored).getState().evaluation;
    expect(store.getState().evaluation).toEqual(sync);
    expect(store.getState().lastValid).toEqual(sync);
    expect(store.getState().comparing).toBe(false);
  });

  it("each building type is one job; only the latest input's answers are shown", () => {
    const m = manual();
    const store = createAppStore(m.requestFrame, "ratchadamri", null, m.evaluator);
    m.drain();
    const before = store.getState().evaluation;
    store.getState().setBuildingType("condo");
    m.frames.shift()?.();
    expect(m.jobs.map((j) => j.job.type)).toEqual(["condo"]);
    const stale = m.jobs.shift();
    // A newer input arrives while the worker is still on the condo job.
    store.getState().setBuildingType("mixed");
    stale?.done(evaluateScenario(example.scenario, example.zone, "condo"));
    expect(store.getState().evaluation).toBe(before);
    m.drain();
    expect(m.jobs).toHaveLength(0);
    expect(store.getState().evaluation).toEqual(
      evaluateScenario(store.getState().scenario, store.getState().zone, "mixed"),
    );
  });

  it("an engine error off the main thread stops the comparison and keeps the last result", () => {
    const m = manual();
    const store = createAppStore(m.requestFrame, "ratchadamri", null, m.evaluator);
    m.drain();
    const before = store.getState().evaluation;
    store.getState().setBuildingType("recommend");
    m.frames.shift()?.();
    expect(store.getState().comparing).toBe(true);
    m.jobs.shift()?.done(null);
    expect(store.getState().comparing).toBe(false);
    expect(store.getState().evaluation).toBe(before);
  });

  it("a restored plot the engine fails on starts empty, so it is not saved again", () => {
    const m = manual();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const store = createAppStore(m.requestFrame, null, restoredOn(star(), "condo"), m.evaluator);
    m.frames.shift()?.();
    m.jobs.shift()?.done(null);
    expect(store.getState().scenario.plot).toEqual([]);
    expect(store.getState().evaluation).toBeNull();
    expect(store.getState().comparing).toBe(false);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it.each(["condo", "recommend"] as const)(
    "%s: a drawing started while a job is in flight re-evaluates on Cancel",
    (type) => {
      const m = manual();
      const store = createAppStore(m.requestFrame, "ratchadamri", null, m.evaluator);
      m.drain();
      store.getState().setBuildingType(type);
      store.getState().setRoadWidth(18);
      m.frames.shift()?.();
      expect(m.jobs).toHaveLength(1);
      store.getState().startDrawing();
      // The answer arrives for an input the drawing has since replaced: dropped.
      const late = m.jobs.shift();
      late?.done(evaluateScenario(late.job.scenario, late.job.zone, late.job.type));
      store.getState().cancelDrawing();
      m.drain();
      const s = store.getState();
      expect(s.comparing).toBe(false);
      expect(s.evaluation).toEqual(evaluateScenario(s.scenario, s.zone));
      expect(s.scenario.roadWidthM).toBe(18);
    },
  );

  it("Start over while a job is in flight: the late answer does not bring the plot back", () => {
    const m = manual();
    const store = createAppStore(m.requestFrame, null, restoredOn(star(), "condo"), m.evaluator);
    m.frames.shift()?.();
    store.getState().startOver();
    const late = m.jobs.shift();
    late?.done(evaluateScenario(late.job.scenario, late.job.zone, late.job.type));
    expect(store.getState().scenario.plot).toEqual([]);
    expect(store.getState().evaluation).toBeNull();
  });

  it("on the main thread (no worker) boot still evaluates at once, as before", () => {
    const store = createAppStore(now, null, restoredOn(example.scenario.plot.slice(), "condo"));
    expect(store.getState().evaluation?.status).toBe("ok");
  });
});
