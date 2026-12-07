// Evaluation off the main thread (PK-93). A 100-corner jagged plot takes about 0.4 s per building
// type to evaluate (2 s for "Recommend one"), so in the browser the engine runs in a Web Worker
// and the page stays responsive. The store talks to an `Evaluator`; tests and environments
// without workers use the synchronous one in store.ts.
import type { BuildingType, Evaluation, Scenario } from "../domain/index.ts";
import { evaluateScenario, type ZoneDetection } from "../state/store.ts";

export interface EvaluationJob {
  scenario: Scenario;
  zone: ZoneDetection;
  type: BuildingType;
}

/** The worker's answer to job `id`: the evaluation, or the message of what the engine threw. */
export type Reply = { id: number; result: Evaluation } | { id: number; error: string };

export interface Evaluator {
  /** True when `done` runs later, after `evaluate` has returned. */
  readonly offThread: boolean;
  /**
   * Evaluates `job` and calls `done` with the result; null when the engine threw off the main
   * thread (logged). Off the main thread, a job still waiting when a newer one arrives is dropped
   * and its `done` never runs: only the latest input matters.
   */
  evaluate(job: EvaluationJob, done: (result: Evaluation | null) => void): void;
}

/** The part of a `Worker` the evaluator uses, so tests can stand in for it. */
export interface WorkerPort {
  postMessage(message: EvaluationJob & { id: number }): void;
  onmessage: ((event: MessageEvent<Reply>) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

const LOG = "[evaluator]";

/** The job on the main thread, after the worker failed; null (logged) when the engine throws. */
function onMainThread(job: EvaluationJob): Evaluation | null {
  try {
    return evaluateScenario(job.scenario, job.zone, job.type);
  } catch (error) {
    console.error(`${LOG} the engine failed on the main thread`, error);
    return null;
  }
}

/**
 * An evaluator over `port`, one job in flight at a time. A newer job replaces the one waiting,
 * so a long drag over a slow plot does not queue up an evaluation per frame. If the worker
 * itself fails (it did not load, or crashed), the latest job in hand and every later one run on
 * the main thread: slower on a jagged plot, but the app keeps working.
 */
export function workerEvaluator(port: WorkerPort): Evaluator {
  type Pending = { job: EvaluationJob; done: (result: Evaluation | null) => void };
  let nextId = 0;
  let inFlight: (Pending & { id: number }) | null = null;
  let waiting: Pending | null = null;
  let broken = false;

  const send = (p: Pending) => {
    nextId += 1;
    inFlight = { ...p, id: nextId };
    port.postMessage({ ...p.job, id: nextId });
  };

  /** The job in flight is answered: start the waiting one, then hand the answer over. */
  const answered = (result: Evaluation | null) => {
    const current = inFlight;
    if (!current) return;
    inFlight = null;
    if (waiting) {
      const next = waiting;
      waiting = null;
      send(next);
    }
    current.done(result);
  };

  port.onmessage = ({ data }) => {
    if (data.id !== inFlight?.id) return;
    if ("error" in data) console.error(`${LOG} the engine failed in the worker`, data.error);
    answered("error" in data ? null : data.result);
  };

  // A reply that cannot be read can only be the one job in flight.
  port.onmessageerror = (event) => {
    console.error(`${LOG} the worker's answer could not be read`, event);
    answered(null);
  };

  port.onerror = (event) => {
    console.error(`${LOG} the worker failed; evaluating on the main thread`, event);
    broken = true;
    // A job waiting means the one in flight is already out of date: only the latest is run.
    const latest = waiting ?? inFlight;
    [inFlight, waiting] = [null, null];
    if (latest) latest.done(onMainThread(latest.job));
  };

  return {
    offThread: true,
    evaluate: (job, done) => {
      if (broken) done(onMainThread(job));
      else if (inFlight) waiting = { job, done };
      else send({ job, done });
    },
  };
}

let shared: Evaluator | null | undefined;

/** The app's worker-backed evaluator, shared by every store; null where there are no workers
 * (tests, jsdom), so the store evaluates synchronously there. */
export function browserEvaluator(): Evaluator | null {
  if (shared === undefined) {
    shared =
      typeof Worker === "function"
        ? workerEvaluator(
            new Worker(new URL("./evaluate.worker.ts", import.meta.url), { type: "module" }),
          )
        : null;
  }
  return shared;
}
