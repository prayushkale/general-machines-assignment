// Coalesce many requests into one run per animation frame (research R10).

export type RequestFrame = (cb: () => void) => void;

export const browserFrame: RequestFrame = (cb) => {
  requestAnimationFrame(() => {
    cb();
  });
};

/** Returns `request()`: calling it any number of times before the frame runs `run` once. */
export function createFrameScheduler(run: () => void, requestFrame: RequestFrame): () => void {
  let pending = false;
  return () => {
    if (pending) return;
    pending = true;
    requestFrame(() => {
      pending = false;
      run();
    });
  };
}
