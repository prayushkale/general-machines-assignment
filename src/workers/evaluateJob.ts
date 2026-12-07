// The worker's side of an evaluation (PK-93), kept apart from the worker's message wiring so it
// can be tested in plain Node.
import { evaluateScenario } from "../state/store.ts";
import type { EvaluationJob, Reply } from "./evaluator.ts";

/** Evaluates one job; an engine error becomes an error reply, so the page hears about it. */
export function answer({ id, scenario, zone, type }: EvaluationJob & { id: number }): Reply {
  try {
    return { id, result: evaluateScenario(scenario, zone, type) };
  } catch (error) {
    return { id, error: error instanceof Error ? (error.stack ?? error.message) : String(error) };
  }
}
