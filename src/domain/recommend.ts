// "Recommend one" (FR-037, US3-4): the building type with the most legal floor area, with a
// one-sentence reason and no money. Ties go to the most floor area left for uses after parking
// (parking counts toward the cap), then to the selector's order (decision, user 2026-12-06).
import type { Design } from "./design/types.ts";
import { BUILDING_TYPE_LABELS, type ConcreteBuildingType } from "./scenario/scenario.ts";

/** The five types "Recommend one" compares, in the selector's order. */
export const RECOMMENDABLE: readonly ConcreteBuildingType[] = [
  "office-retail",
  "condo",
  "hotel-retail",
  "retail-leisure",
  "mixed",
];

/** A type's best legal design: 0 m² when none of its designs is feasible. */
export interface TypeOutcome {
  type: ConcreteBuildingType;
  floorAreaM2: number;
  /** Floor area left for uses: the design's total minus its parking floors. */
  useAreaM2: number;
}

/** The pick and its one-sentence reason; `type: null` (and 0 m²) when no type fits. */
export type Recommendation =
  | { type: ConcreteBuildingType; floorAreaM2: number; useAreaM2: number; reason: string }
  | { type: null; floorAreaM2: 0; useAreaM2: 0; reason: string };

/** Floor areas this close are the same cap, give or take float noise. */
const SAME_M2 = 1;

const useArea = (d: Design) => d.totalGfaM2 - d.parking.areaM2;

/** The feasible design with the most floor area (ties: the most use area, then the first);
 * null when none is feasible. The design card shown by default (PK-101). */
export function bestDesign(designs: readonly Design[]): Design | null {
  let best: Design | null = null;
  for (const d of designs) {
    if (!d.feasible) continue;
    if (
      !best ||
      d.totalGfaM2 > best.totalGfaM2 + SAME_M2 ||
      (d.totalGfaM2 > best.totalGfaM2 - SAME_M2 && useArea(d) > useArea(best) + SAME_M2)
    )
      best = d;
  }
  return best;
}

export function outcomeOf(
  type: ConcreteBuildingType,
  e: { designs: readonly Design[] },
): TypeOutcome {
  const best = bestDesign(e.designs);
  return best
    ? { type, floorAreaM2: best.totalGfaM2, useAreaM2: useArea(best) }
    : { type, floorAreaM2: 0, useAreaM2: 0 };
}

const m2 = (n: number) => `${Math.round(n).toLocaleString("en-US")} m²`;
const others = (n: number) => `${String(n)} other type${n === 1 ? "" : "s"}`;

export function pickRecommendation(outcomes: readonly TypeOutcome[]): Recommendation {
  const fits = outcomes.filter((o) => o.floorAreaM2 > 0);
  if (fits.length === 0)
    return {
      type: null,
      floorAreaM2: 0,
      useAreaM2: 0,
      reason: "No building type fits on this plot and road.",
    };

  const most = Math.max(...fits.map((o) => o.floorAreaM2));
  const tied = fits.filter((o) => o.floorAreaM2 >= most - SAME_M2);
  const mostUse = Math.max(...tied.map((o) => o.useAreaM2));
  const winners = tied.filter((o) => o.useAreaM2 >= mostUse - SAME_M2);
  // `outcomes` are in the selector's order, so the first winner is first in the list.
  const pick = winners[0] as TypeOutcome;
  const label = BUILDING_TYPE_LABELS[pick.type];

  let reason: string;
  if (fits.length === 1) {
    reason = `${label} is the only type that fits here: ${m2(pick.floorAreaM2)} of floor area.`;
  } else if (tied.length === 1) {
    const runnerUp = fits
      .filter((o) => o !== pick)
      .reduce((a, b) => (b.floorAreaM2 > a.floorAreaM2 ? b : a));
    reason = `${label} allows the most floor area here: ${m2(pick.floorAreaM2)}, against ${m2(runnerUp.floorAreaM2)} for ${BUILDING_TYPE_LABELS[runnerUp.type]}.`;
  } else if (tied.length === RECOMMENDABLE.length) {
    // Every type reaches the same floor area (usually the cap): only parking tells them apart.
    const same = `All five types reach the same floor area, ${m2(most)}`;
    reason =
      winners.length === 1
        ? `${same}; ${label} leaves the most for uses after parking (${m2(pick.useAreaM2)}).`
        : `${same}, and leave the same for uses after parking; ${label} is first in the list.`;
  } else if (winners.length === 1) {
    reason = `${label} allows the most floor area here (${m2(most)}, tied with ${others(tied.length - 1)}) and needs the least parking, leaving ${m2(pick.useAreaM2)} for uses.`;
  } else {
    reason = `${label} allows the most floor area here (${m2(most)}, tied with ${others(winners.length - 1)} on floor area and parking); it is first in the list.`;
  }
  return { type: pick.type, floorAreaM2: pick.floorAreaM2, useAreaM2: pick.useAreaM2, reason };
}
