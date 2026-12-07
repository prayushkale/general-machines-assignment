// Web Worker entry (PK-93): evaluates each job it is sent and posts the reply back.
import { answer } from "./evaluateJob.ts";
import type { EvaluationJob } from "./evaluator.ts";

self.onmessage = (event: MessageEvent<EvaluationJob & { id: number }>) => {
  self.postMessage(answer(event.data));
};
