// Game feel (spec 002 § S15 AC2): when the corner click and the floor thunks sound, and when the
// short "every rule passes" celebration fires. Pure functions; Juice.tsx wires them up.
import { FLOOR_DROP_MS, floorStart } from "../map/cinematic.ts";
import type { AppState } from "../state/store.ts";

/** A tall building lands dozens of floors in about a second: thunk on a few of them only. */
export const MAX_THUNKS = 8;
/** Thunks closer than this blur into a rattle. */
const MIN_GAP_MS = 60;

/** The levels the 3D build stacks one by one (threeLayer groups floor meshes by level). */
export function floorCount(design: { floors: readonly { level: number }[] }): number {
  return new Set(design.floors.map((f) => f.level)).size;
}

/** When to thunk, in ms after the build starts: as floors land, at most MAX_THUNKS, spread
 * evenly up the building and always including the top floor's landing. */
export function thunkTimes(floors: number): number[] {
  if (floors <= 0) return [];
  const picks =
    floors <= MAX_THUNKS
      ? Array.from({ length: floors }, (_, i) => i)
      : Array.from({ length: MAX_THUNKS }, (_, k) =>
          Math.round((k * (floors - 1)) / (MAX_THUNKS - 1)),
        );
  const times: number[] = [];
  for (const i of picks) {
    const t = floorStart(i, floors) + FLOOR_DROP_MS;
    const last = times.at(-1);
    if (last === undefined || t - last >= MIN_GAP_MS) times.push(t);
    // Too close to the one before: the top floor's landing replaces it.
    else if (i === floors - 1) times[times.length - 1] = t;
  }
  return times;
}

/** A corner was placed while drawing. */
export function cornerAdded(prev: AppState, next: AppState): boolean {
  return (
    next.draw.mode === "drawing" &&
    next.draw.corners.length > (prev.draw.mode === "drawing" ? prev.draw.corners.length : 0)
  );
}

/**
 * What a celebration is for: the place, building type and selected design, when that design
 * works and none of its rules fails. "To settle" and "On drawings" rows are not fails (the FAR
 * bonus is always "to settle"), so every rule that can be checked now passes. Null otherwise,
 * including while the input is invalid and the result on screen is out of date.
 */
export function celebrationKey(s: AppState): string | null {
  return selectedFails(s) ? null : designKey(s);
}

/** The place, building type and selected design of the current valid result, pass or fail;
 * null while there is none (no plot, or the input is invalid). */
export function designKey(s: AppState): string | null {
  if (!s.lastValid || !s.lastValidInput || s.evaluation?.status !== "ok") return null;
  return [s.lastValidInput.placeKey, s.scenario.buildingType, s.scenario.selectedDesign].join("|");
}

/** The current (valid) result's selected design does not work or fails a rule. False while the
 * input is invalid: a half-typed road width says nothing about the design. */
export function selectedFails(s: AppState): boolean {
  if (!s.lastValid || s.evaluation?.status !== "ok") return false;
  const d = s.lastValid.designs.find((x) => x.typology === s.scenario.selectedDesign);
  return !d?.feasible || d.checklist.some((i) => i.verdict === "fail");
}
