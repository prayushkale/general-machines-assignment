// Research R5: no map source records right-of-way, so a road's lane count gives an estimate the
// user must confirm (FR-007). Lanes of 3.5 m plus 3.0 m of footpath and verge on each side.
const LANE_M = 3.5;
const SIDES_M = 2 * 3.0;

export function estimateRoadWidth(lanes: number): number {
  return Math.round(lanes * LANE_M + SIDES_M);
}
