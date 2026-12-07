// @vitest-environment node
// PK-93: the off-main-thread evaluator. One job in flight; a newer job replaces the one waiting
// (only the latest input matters); a worker that fails falls back to the main thread.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppStore, evaluateScenario, type ZoneDetection } from "../state/store.ts";
import { answer } from "./evaluateJob.ts";
import { workerEvaluator, type EvaluationJob, type Reply, type WorkerPort } from "./evaluator.ts";
import type { Evaluation } from "../domain/index.ts";

/** A worker stand-in: records posted jobs; the test answers them when it likes. */
function fakePort() {
  const posted: (EvaluationJob & { id: number })[] = [];
  const port: WorkerPort = {
    onmessage: null,
    onmessageerror: null,
    onerror: null,
    postMessage: (msg) => {
      posted.push(msg);
    },
  };
  const reply = (r: Reply) => {
    port.onmessage?.({ data: r } as MessageEvent<Reply>);
  };
  /** Answers the job by really evaluating it, as the worker would. */
  const settle = (i: number) => {
    reply(answer(posted[i] as EvaluationJob & { id: number }));
  };
  return { port, posted, reply, settle };
}

const now = (cb: () => void) => {
  cb();
};
const example = createAppStore(now, "ratchadamri").getState();
const job = (type: EvaluationJob["type"] = "condo"): EvaluationJob => ({
  scenario: example.scenario,
  zone: example.zone,
  type,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("workerEvaluator", () => {
  it("posts a job and hands the worker's answer to its callback", () => {
    const { port, posted, settle } = fakePort();
    const ev = workerEvaluator(port);
    expect(ev.offThread).toBe(true);
    const done = vi.fn();
    ev.evaluate(job(), done);
    expect(posted).toHaveLength(1);
    expect(done).not.toHaveBeenCalled();
    settle(0);
    expect(done).toHaveBeenCalledWith(evaluateScenario(example.scenario, example.zone, "condo"));
  });

  it("keeps one job in flight: a newer job replaces the one waiting", () => {
    const { port, posted, settle } = fakePort();
    const ev = workerEvaluator(port);
    const [first, second, third] = [vi.fn(), vi.fn(), vi.fn()];
    ev.evaluate(job("condo"), first);
    ev.evaluate(job("mixed"), second);
    ev.evaluate(job("hotel-retail"), third);
    expect(posted.map((p) => p.type)).toEqual(["condo"]);
    settle(0);
    expect(first).toHaveBeenCalledTimes(1);
    // The waiting "mixed" job was superseded before it started: never posted, never answered.
    expect(posted.map((p) => p.type)).toEqual(["condo", "hotel-retail"]);
    settle(1);
    expect(second).not.toHaveBeenCalled();
    expect(third).toHaveBeenCalledTimes(1);
  });

  it("an engine error in the worker is logged and reported as null", () => {
    const { port, posted, reply } = fakePort();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const done = vi.fn();
    workerEvaluator(port).evaluate(job(), done);
    reply({ id: (posted[0] as { id: number }).id, error: "boom" });
    expect(done).toHaveBeenCalledWith(null);
    expect(errors).toHaveBeenCalled();
  });

  it("a worker that fails to run falls back to the main thread", () => {
    const { port, posted } = fakePort();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ev = workerEvaluator(port);
    const [inFlight, waiting, later] = [vi.fn(), vi.fn(), vi.fn()];
    ev.evaluate(job("condo"), inFlight);
    ev.evaluate(job("mixed"), waiting);
    port.onerror?.(new Event("error") as ErrorEvent);
    const expected = (t: EvaluationJob["type"]) =>
      evaluateScenario(example.scenario, example.zone, t);
    // The job in flight was already out of date: only the latest one runs.
    expect(inFlight).not.toHaveBeenCalled();
    expect(waiting).toHaveBeenCalledWith(expected("mixed"));
    ev.evaluate(job("hotel-retail"), later);
    expect(later).toHaveBeenCalledWith(expected("hotel-retail"));
    expect(posted).toHaveLength(1);
    expect(errors).toHaveBeenCalled();
  });

  it("after the worker fails, an engine error on the main thread is reported as null", () => {
    const { port } = fakePort();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ev = workerEvaluator(port);
    const broken: EvaluationJob = {
      ...job(),
      scenario: { ...example.scenario, plot: null as never },
    };
    const [inFlight, later] = [vi.fn(), vi.fn()];
    ev.evaluate(broken, inFlight);
    expect(() => port.onerror?.(new Event("error") as ErrorEvent)).not.toThrow();
    expect(inFlight).toHaveBeenCalledWith(null);
    ev.evaluate(broken, later);
    expect(later).toHaveBeenCalledWith(null);
    expect(errors).toHaveBeenCalledTimes(3);
  });

  it("an answer that cannot be read ends the job in flight, and the waiting one goes next", () => {
    const { port, posted } = fakePort();
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ev = workerEvaluator(port);
    const [first, second] = [vi.fn(), vi.fn()];
    ev.evaluate(job("condo"), first);
    ev.evaluate(job("mixed"), second);
    port.onmessageerror?.(new MessageEvent("messageerror"));
    expect(first).toHaveBeenCalledWith(null);
    expect(posted.map((p) => p.type)).toEqual(["condo", "mixed"]);
    expect(errors).toHaveBeenCalled();
  });

  it("an answer for a job no longer in flight is ignored", () => {
    const { port, reply } = fakePort();
    const done = vi.fn();
    workerEvaluator(port).evaluate(job(), done);
    reply({ id: 999, error: "not mine" });
    expect(done).not.toHaveBeenCalled();
  });
});

describe("answer (the worker's side)", () => {
  it("returns the same evaluation the main thread computes, and it survives the copy", () => {
    const zone: ZoneDetection = example.zone;
    const reply = answer({ id: 7, scenario: example.scenario, zone, type: "recommend" });
    expect(reply.id).toBe(7);
    const result = (reply as { result: Evaluation }).result;
    expect(result).toEqual(evaluateScenario(example.scenario, zone, "recommend"));
    // postMessage copies with the structured clone algorithm: nothing may be lost on the way.
    expect(structuredClone(result)).toEqual(result);
  });
});
