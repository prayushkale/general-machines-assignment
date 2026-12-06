// The use stack per building type (FR-031; data-model.md Assumptions.podiumFloors, mixedSplit):
// a retail podium at street level, then the primary use(s) above. Parking floors, when the
// basements are full, go between the podium and the primary use (solve.ts).
import type { Assumptions } from "../scenario/assumptions.ts";
import type { ConcreteBuildingType } from "../scenario/scenario.ts";
import type { FloorUse } from "./types.ts";

export type PrimaryUse = Exclude<FloorUse, "parking">;

export interface StackPlan {
  /** Retail floors at street level: a floor count, or floors until `podiumTargetM2` is reached. */
  podiumFloors: number;
  podiumTargetM2: number;
  /** Primary uses bottom to top; each takes floors until its target, the last one until full. */
  tower: { use: PrimaryUse; targetM2: number }[];
}

/**
 * `budgetM2` is the floor area left for uses once basements are counted; it only sizes the
 * Mixed split. "Recommend one" never gets here: evaluate() solves each concrete type.
 */
export function useStack(type: ConcreteBuildingType, a: Assumptions, budgetM2: number): StackPlan {
  const podium = { podiumFloors: a.podiumFloors, podiumTargetM2: Infinity };
  switch (type) {
    case "office-retail":
      return { ...podium, tower: [{ use: "office", targetM2: Infinity }] };
    case "hotel-retail":
      return { ...podium, tower: [{ use: "hotel", targetM2: Infinity }] };
    case "retail-leisure":
      return { ...podium, tower: [{ use: "retail", targetM2: Infinity }] };
    case "condo":
      // A condo has no retail podium (data-model.md Assumptions.podiumFloors).
      return {
        podiumFloors: 0,
        podiumTargetM2: 0,
        tower: [{ use: "residential", targetM2: Infinity }],
      };
    case "mixed": {
      // A use with a 0 % share gets no floors; the topmost use present takes what is left.
      const { retail, office, residential } = a.mixedSplit;
      const tower: StackPlan["tower"] = [];
      if (office > 0) tower.push({ use: "office", targetM2: (office / 100) * budgetM2 });
      if (residential > 0) tower.push({ use: "residential", targetM2: Infinity });
      else if (tower[0]) tower[0].targetM2 = Infinity;
      return { podiumFloors: Infinity, podiumTargetM2: (retail / 100) * budgetM2, tower };
    }
  }
}
