// Input checks for evaluate() and the live drag check (FR-054, contract G8). Each problem is a
// coded issue with the in-place message from the spec's Edge Cases; nothing here throws.
import { isSimple, signedArea } from "../geometry/polygon.ts";
import type { Vec2 } from "../types.ts";

export type IssueCode =
  | "PLOT_TOO_FEW_CORNERS"
  | "PLOT_TOO_MANY_CORNERS"
  | "PLOT_ZERO_AREA"
  | "PLOT_SELF_INTERSECTS"
  | "FRONTAGE_EDGE_INVALID"
  | "ROAD_WIDTH_MISSING";

export interface InputIssue {
  code: IssueCode;
  message: string;
}

/** data-model.md Scenario.plot: 3–100 corners (CHK024). */
export const MAX_CORNERS = 100;
const MIN_AREA_M2 = 1e-6;

const ISSUE_TEXT: Record<IssueCode, string> = {
  PLOT_TOO_FEW_CORNERS: "Add at least 3 corners",
  PLOT_TOO_MANY_CORNERS: `Use at most ${String(MAX_CORNERS)} corners`,
  PLOT_ZERO_AREA: "The plot has no area; move a corner",
  PLOT_SELF_INTERSECTS: "Plot edges cross; drag a corner to fix",
  FRONTAGE_EDGE_INVALID: "Pick the edge that faces the road",
  ROAD_WIDTH_MISSING: "Enter the road's right-of-way width",
};

export const issue = (code: IssueCode): InputIssue => ({ code, message: ISSUE_TEXT[code] });

function isFinitePoint(p: Vec2): boolean {
  return Number.isFinite(p[0]) && Number.isFinite(p[1]);
}

/** Every corner on one line (or all on one spot): the outline encloses nothing. */
function isFlat(points: readonly Vec2[]): boolean {
  const a = points[0] as Vec2;
  let b = a;
  let far = 0;
  for (const p of points) {
    const d = Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (d > far) [b, far] = [p, d];
  }
  if (far < 1e-9) return true;
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  return points.every((p) => Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / far < 1e-6);
}

/** Shape problems of a plot in local metres, most basic first. */
export function plotIssues(points: readonly Vec2[]): InputIssue[] {
  if (points.length < 3) return [issue("PLOT_TOO_FEW_CORNERS")];
  if (points.length > MAX_CORNERS) return [issue("PLOT_TOO_MANY_CORNERS")];
  if (!points.every(isFinitePoint) || isFlat(points)) return [issue("PLOT_ZERO_AREA")];
  // A crossing plot's signed area is meaningless (a bow-tie's halves cancel), so only the
  // crossing is reported: "drag a corner to fix" is the one thing to do.
  if (!isSimple(points)) return [issue("PLOT_SELF_INTERSECTS")];
  if (Math.abs(signedArea(points)) < MIN_AREA_M2) return [issue("PLOT_ZERO_AREA")];
  return [];
}

export function frontageIssues(frontageEdge: number, corners: number): InputIssue[] {
  if (corners < 3) return [];
  return Number.isInteger(frontageEdge) && frontageEdge >= 0 && frontageEdge < corners
    ? []
    : [issue("FRONTAGE_EDGE_INVALID")];
}

export function roadWidthIssues(roadWidthM: number | null): InputIssue[] {
  return roadWidthM !== null && Number.isFinite(roadWidthM) && roadWidthM > 0
    ? []
    : [issue("ROAD_WIDTH_MISSING")];
}
