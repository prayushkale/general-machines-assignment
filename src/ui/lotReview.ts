// PK-106 (spec 004 §S7): the Empty-Lots Review, a hidden curation mode (`?review-lots=1`) for
// checking each OSM "possibly vacant" lot by eye. Pure state: one decision per lot (Free / Not
// free / Skip), an undo history, the quick filter and the lot on show, saved in localStorage
// under `bb:lot-review:v1` (AC3); and the export of the Free lots (AC4). Lots are stepped through
// in file order (`ids`), so the reviewer's place is the same after a reload.
import * as v from "valibot";
import type { VacantLotCollection } from "../data/schemas.ts";

export const REVIEW_KEY = "bb:lot-review:v1";

export type Decision = "free" | "not-free" | "skip";
export type ReviewFilter = "unreviewed" | "free" | "not-free" | "all";

const DecisionSchema = v.picklist(["free", "not-free", "skip"]);
const ReviewSchema = v.object({
  /** Lot id (as a string, JSON keys) → decision. */
  decisions: v.record(v.string(), DecisionSchema),
  /** Newest last: which lot was decided, and its decision before (null: none). */
  history: v.array(v.object({ id: v.number(), before: v.nullable(DecisionSchema) })),
  filter: v.picklist(["unreviewed", "free", "not-free", "all"]),
  /** The lot on show; null means the first lot the filter allows. */
  current: v.nullable(v.number()),
});
export type ReviewData = v.InferOutput<typeof ReviewSchema>;

export const EMPTY_REVIEW: ReviewData = {
  decisions: {},
  history: [],
  filter: "unreviewed",
  current: null,
};

/** Undo reaches back this far; older steps are dropped so the saved value stays small. */
const HISTORY_MAX = 200;

/** AC1: the curation mode is on only with `?review-lots=1`. */
export function isReviewMode(search: string): boolean {
  return new URLSearchParams(search).get("review-lots") === "1";
}

const decisionOf = (d: ReviewData, id: number): Decision | undefined => d.decisions[String(id)];

function allows(filter: ReviewFilter, decision: Decision | undefined): boolean {
  if (filter === "all") return true;
  if (filter === "unreviewed") return decision === undefined;
  return decision === filter;
}

/** The first lot from `start` on (wrapping round) that the filter allows, or null. */
function firstAllowed(d: ReviewData, ids: readonly number[], start: number): number | null {
  for (let k = 0; k < ids.length; k++) {
    const id = ids[(start + k) % ids.length];
    if (id !== undefined && allows(d.filter, decisionOf(d, id))) return id;
  }
  return null;
}

/** The lot on show: `current` when the filter allows it, else the first lot it does. */
export function currentLot(d: ReviewData, ids: readonly number[]): number | null {
  if (d.current !== null && ids.includes(d.current) && allows(d.filter, decisionOf(d, d.current)))
    return d.current;
  return firstAllowed(d, ids, 0);
}

/** Decide the lot on show, then move on to the next lot the filter allows. */
export function decide(d: ReviewData, ids: readonly number[], decision: Decision): ReviewData {
  const id = currentLot(d, ids);
  if (id === null) return d;
  const next: ReviewData = {
    ...d,
    decisions: { ...d.decisions, [String(id)]: decision },
    history: [...d.history, { id, before: decisionOf(d, id) ?? null }].slice(-HISTORY_MAX),
  };
  const after = firstAllowed(next, ids, ids.indexOf(id) + 1);
  return { ...next, current: after };
}

/** Take back the last decision and show that lot again (under All if the filter would hide it). */
export function undo(d: ReviewData, ids: readonly number[]): ReviewData {
  const last = d.history[d.history.length - 1];
  if (!last) return d;
  const key = String(last.id);
  const decisions = Object.fromEntries(Object.entries(d.decisions).filter(([k]) => k !== key));
  if (last.before !== null) decisions[key] = last.before;
  const next: ReviewData = { ...d, decisions, history: d.history.slice(0, -1), current: last.id };
  return currentLot(next, ids) === last.id ? next : { ...next, filter: "all" };
}

/** Switch the quick filter; the lot on show stays when the new filter allows it. */
export function setFilter(d: ReviewData, ids: readonly number[], filter: ReviewFilter): ReviewData {
  const next = { ...d, filter };
  return { ...next, current: currentLot(next, ids) };
}

export interface ReviewCounts {
  total: number;
  /** Lots with any decision, Skip included. */
  reviewed: number;
  free: number;
  notFree: number;
  skipped: number;
}

/** Counts over the lots in the file (decisions for lots no longer in it are not counted). */
export function reviewCounts(d: ReviewData, ids: readonly number[]): ReviewCounts {
  const c: ReviewCounts = { total: ids.length, reviewed: 0, free: 0, notFree: 0, skipped: 0 };
  for (const id of ids) {
    const decision = decisionOf(d, id);
    if (decision === undefined) continue;
    c.reviewed += 1;
    if (decision === "free") c.free += 1;
    else if (decision === "not-free") c.notFree += 1;
    else c.skipped += 1;
  }
  return c;
}

/** The saved review, or an empty one (nothing saved, a broken value, or no storage at all). */
export function loadReview(storage: Storage | null): ReviewData {
  try {
    const raw = storage?.getItem(REVIEW_KEY);
    if (!raw) return EMPTY_REVIEW;
    const r = v.safeParse(ReviewSchema, JSON.parse(raw));
    return r.success ? r.output : EMPTY_REVIEW;
  } catch {
    return EMPTY_REVIEW;
  }
}

/** Saves at once (AC3). A full or blocked storage loses the save, not the review on screen. */
export function saveReview(storage: Storage | null, d: ReviewData): void {
  try {
    storage?.setItem(REVIEW_KEY, JSON.stringify(d));
  } catch (error) {
    console.error("[lot review] could not save", error);
  }
}

/** AC4: the lots marked Free, as a lots file stamped with when they were checked. */
export function exportVerified(
  lots: VacantLotCollection,
  d: ReviewData,
  now: Date,
): VacantLotCollection {
  return {
    type: "FeatureCollection",
    features: lots.features.filter((f) => decisionOf(d, f.properties.id) === "free"),
    verifiedAt: now.toISOString(),
  };
}
