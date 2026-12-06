// PK-67 cinematic build (spec S13): one clock drives the whole sequence, so it can be skipped to
// its end in one step. The camera carries everything (one ease to 3D with a slow 15° orbit, as
// long as the build); on screen: the string line → the existing carve → floors stack one by one
// (bottom first, gaps shrinking) → the totals count up, overlapping the last floors' landing.

export const STRING_END_MS = 440; // PK-54 string line (DESIGN §9)
export const CARVE_END_MS = STRING_END_MS + 900; // the carve, ≤ 900 ms (DESIGN §9)
/** The window the floors stack in, and how long one floor takes to land. */
const FLOORS_MS = 1160;
export const FLOOR_DROP_MS = 240;
/** The totals start counting this long before the last floor lands. */
const TOTALS_LEAD_MS = 150;
const TOTALS_MS = 600;
const TOTALS_START_MS = CARVE_END_MS + FLOORS_MS - TOTALS_LEAD_MS;
export const BUILD_MS = TOTALS_START_MS + TOTALS_MS;
/** How far a floor falls before it lands, in metres. */
export const DROP_M = 3;
/** The slow orbit while the build plays, in degrees (anticlockwise seen from above). */
export const ORBIT_DEG = 15;

/** What the build tells the stage: still playing (with the totals' count, 0..1), or landed. */
export type BuildState =
  { phase: "playing"; totals: number; key: string } | { phase: "ready"; key: string };

export interface BuildFrame {
  /** 0..1 progress of each part; `floors` has one entry per floor, bottom first. */
  string: number;
  carve: number;
  floors: number[];
  totals: number;
  done: boolean;
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const progress = (elapsed: number, start: number, ms: number) => clamp01((elapsed - start) / ms);

/** When floor i of n starts to drop: the first as the carve ends, later ones closer together. */
export function floorStart(i: number, n: number): number {
  const u = n > 0 ? i / n : 0;
  return CARVE_END_MS + (FLOORS_MS - FLOOR_DROP_MS) * (1 - (1 - u) * (1 - u));
}

/** The build `elapsedMs` after it started (Infinity: skipped to the end). */
export function buildFrame(elapsedMs: number, floorCount: number): BuildFrame {
  return {
    string: progress(elapsedMs, 0, STRING_END_MS),
    carve: progress(elapsedMs, STRING_END_MS, CARVE_END_MS - STRING_END_MS),
    floors: Array.from({ length: floorCount }, (_, i) =>
      progress(elapsedMs, floorStart(i, floorCount), FLOOR_DROP_MS),
    ),
    totals: progress(elapsedMs, TOTALS_START_MS, TOTALS_MS),
    done: elapsedMs >= BUILD_MS,
  };
}

/** The bearing the orbit ends on, from the bearing now, kept in -180..180. */
export function orbitBearing(bearing: number): number {
  const b = (((bearing - ORBIT_DEG + 180) % 360) + 360) % 360;
  return b - 180;
}

/** The final frame: what a skipped, finished or absent build shows. */
const DONE_FRAME = (floorCount: number): BuildFrame =>
  buildFrame(Number.POSITIVE_INFINITY, floorCount);

/**
 * The build's state (PK-67): which build plays and since when. `tick` is called once per frame
 * drawn; the clock starts on the first one (so the build is seen from its start), reports
 * "playing" each frame and "ready" exactly once when it lands. Time comes from `now`, so it is
 * testable without a GPU.
 */
export function createBuildClock(now: () => number, reducedMotion: () => boolean) {
  /** `start` null: not drawn yet; -Infinity: skipped (or reduced motion) — lands next frame. */
  let build: { key: string; start: number | null } | null = null;
  const frame = (floorCount: number): BuildFrame => {
    if (!build) return DONE_FRAME(floorCount);
    return buildFrame(build.start === null ? 0 : now() - build.start, floorCount);
  };
  return {
    /** Start (or restart) a build from the beginning; reduced motion lands it at once (AC3). */
    play(key: string): void {
      build = { key, start: reducedMotion() ? Number.NEGATIVE_INFINITY : null };
    },
    /** Land a playing build at once (AC3). Returns whether one was playing. */
    skip(): boolean {
      if (!build) return false;
      build.start = Number.NEGATIVE_INFINITY;
      return true;
    },
    /** End a build without landing it (a new place, a cleared plot): no "ready". */
    drop(): void {
      build = null;
    },
    playing: (): boolean => build !== null,
    /** The frame to show now (the final frame when no build plays). */
    frame,
    /** One frame drawn: the frame to show and the state to report (null: nothing playing). */
    tick(floorCount: number): { frame: BuildFrame; state: BuildState | null } {
      if (!build) return { frame: DONE_FRAME(floorCount), state: null };
      build.start ??= now();
      const f = frame(floorCount);
      const { key } = build;
      if (!f.done) return { frame: f, state: { phase: "playing", totals: f.totals, key } };
      build = null;
      return { frame: f, state: { phase: "ready", key } };
    },
  };
}

export type BuildClock = ReturnType<typeof createBuildClock>;

/**
 * What a skip does to the build's camera (AC3): a key lands it at the end of its move; a press
 * or wheel on the map stops it where it is (what was grabbed stays under the pointer); one
 * anywhere else (a design card, the rail) lands it too, so it never freezes part-way.
 */
export function skipCamera(eventType: string, onMap: boolean): "jump" | "stop" {
  return eventType !== "keydown" && onMap ? "stop" : "jump";
}
