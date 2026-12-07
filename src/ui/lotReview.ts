// PK-106 (spec 004 §S7): the Empty-Lots Review, a hidden curation mode (`?review-lots=1`) for
// checking each OSM "possibly vacant" lot by eye. Pure state: one decision per lot (Free / Not
// free / Skip), an undo history, the quick filter and the lot on show, saved in localStorage
// under `bb:lot-review:v1` (AC3); and the export of the Free lots (AC4). Lots are stepped through
// in file order (`keys`), so the reviewer's place is the same after a reload. A lot's key is its
// OSM way ("way/123"), not its `id`: ids are positions in the file and shift when the snapshot is
// re-run, which would move a saved "Free" onto another lot (Stage 9).
import * as v from "valibot";
import type { VacantLotCollection } from "../data/schemas.ts";

export const REVIEW_KEY = "bb:lot-review:v1";

export type Decision = "free" | "not-free" | "skip";
export type ReviewFilter = "unreviewed" | "free" | "not-free" | "all";

const DecisionSchema = v.picklist(["free", "not-free", "skip"]);
const ReviewSchema = v.object({
  /** Lot key (its OSM way) → decision. */
  decisions: v.record(v.string(), DecisionSchema),
  /** Newest last: which lot was decided, and its decision before (null: none). */
  history: v.array(v.object({ key: v.string(), before: v.nullable(DecisionSchema) })),
  filter: v.picklist(["unreviewed", "free", "not-free", "all"]),
  /** The lot on show; null means the first lot the filter allows. */
  current: v.nullable(v.string()),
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

const decisionOf = (d: ReviewData, key: string): Decision | undefined => d.decisions[key];

/** The key a lot is saved under: its OSM way, stable across snapshot re-runs. */
export const lotKey = (lot: { properties: { osm: string } }): string => lot.properties.osm;

function allows(filter: ReviewFilter, decision: Decision | undefined): boolean {
  if (filter === "all") return true;
  if (filter === "unreviewed") return decision === undefined;
  return decision === filter;
}

/** The first lot from `start` on (wrapping round) that the filter allows, or null. */
function firstAllowed(d: ReviewData, keys: readonly string[], start: number): string | null {
  for (let k = 0; k < keys.length; k++) {
    const key = keys[(start + k) % keys.length];
    if (key !== undefined && allows(d.filter, decisionOf(d, key))) return key;
  }
  return null;
}

/** The lot on show: `current` when the filter allows it, else the first lot it does. */
export function currentLot(d: ReviewData, keys: readonly string[]): string | null {
  if (d.current !== null && keys.includes(d.current) && allows(d.filter, decisionOf(d, d.current)))
    return d.current;
  return firstAllowed(d, keys, 0);
}

/** Decide the lot on show, then move on to the next lot the filter allows. */
export function decide(d: ReviewData, keys: readonly string[], decision: Decision): ReviewData {
  const key = currentLot(d, keys);
  if (key === null) return d;
  const next: ReviewData = {
    ...d,
    decisions: { ...d.decisions, [key]: decision },
    history: [...d.history, { key, before: decisionOf(d, key) ?? null }].slice(-HISTORY_MAX),
  };
  const after = firstAllowed(next, keys, keys.indexOf(key) + 1);
  return { ...next, current: after };
}

/** Take back the last decision and show that lot again (under All if the filter would hide it). */
export function undo(d: ReviewData, keys: readonly string[]): ReviewData {
  // Steps for lots no longer in the file cannot be shown again; they are passed over.
  let end = d.history.length;
  while (end > 0 && !keys.includes(d.history[end - 1]?.key ?? "")) end -= 1;
  const last = d.history[end - 1];
  if (!last) return d;
  const { key, before } = last;
  const decisions = Object.fromEntries(Object.entries(d.decisions).filter(([k]) => k !== key));
  if (before !== null) decisions[key] = before;
  const next: ReviewData = { ...d, decisions, history: d.history.slice(0, end - 1), current: key };
  return currentLot(next, keys) === key ? next : { ...next, filter: "all" };
}

/** Switch the quick filter; the lot on show stays when the new filter allows it. */
export function setFilter(
  d: ReviewData,
  keys: readonly string[],
  filter: ReviewFilter,
): ReviewData {
  const next = { ...d, filter };
  return { ...next, current: currentLot(next, keys) };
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
export function reviewCounts(d: ReviewData, keys: readonly string[]): ReviewCounts {
  const c: ReviewCounts = { total: keys.length, reviewed: 0, free: 0, notFree: 0, skipped: 0 };
  for (const key of keys) {
    const decision = decisionOf(d, key);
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

/** Saves at once (AC3). False when it could not (no storage, full, or blocked): the review on
 * screen is kept, and the panel says it is not being saved. */
export function saveReview(storage: Storage | null, d: ReviewData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(REVIEW_KEY, JSON.stringify(d));
    return true;
  } catch (error) {
    console.error("[lot review] could not save", error);
    return false;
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
    features: lots.features.filter((f) => decisionOf(d, lotKey(f)) === "free"),
    verifiedAt: now.toISOString(),
  };
}
