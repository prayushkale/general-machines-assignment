// PK-67: the cinematic build's progress, shared by the stage (which plays it) and the design
// dock (whose totals count up with it), and the "build ready" window event other features
// (S14 narration) listen to. Kept out of the app store: it changes every frame while playing.

export interface BuildProgress {
  playing: boolean;
  /** How far the totals have counted, 0..1; 1 whenever no build is playing. */
  totals: number;
}

export interface BuildProgressStore {
  get: () => BuildProgress;
  set: (next: BuildProgress) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createBuildProgress(): BuildProgressStore {
  let state: BuildProgress = { playing: false, totals: 1 };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next) {
      if (next.playing === state.playing && next.totals === state.totals) return;
      state = next;
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The app's one build (the stage writes it, the dock reads it). */
export const buildProgress = createBuildProgress();

/** A number counted up to `value` by `t` (0..1), easing out so most of the count comes early. */
export function countUp(value: number, t: number): number {
  if (t >= 1) return value;
  return value * (1 - Math.pow(1 - Math.max(0, t), 3));
}

/** Fired on window when a build has landed (played out, skipped, or shown at once). */
export const BUILD_READY = "build-ready";

export interface BuildReadyDetail {
  /** The place that was built (a preset id or `drawn-<n>`). */
  key: string;
}

export function emitBuildReady(detail: BuildReadyDetail): void {
  window.dispatchEvent(new CustomEvent<BuildReadyDetail>(BUILD_READY, { detail }));
}

/** Calls `listener` on every "build ready"; returns an unsubscribe. */
export function onBuildReady(listener: (detail: BuildReadyDetail) => void): () => void {
  const handler = (e: Event) => {
    listener((e as CustomEvent<BuildReadyDetail>).detail);
  };
  window.addEventListener(BUILD_READY, handler);
  return () => {
    window.removeEventListener(BUILD_READY, handler);
  };
}
