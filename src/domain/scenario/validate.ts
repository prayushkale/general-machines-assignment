// Input checks for evaluate() and the live drag check (FR-054, contract G8). Each problem is a
// coded issue with the in-place message from the spec's Edge Cases; nothing here throws.
import { isSimple, signedArea } from "../geometry/polygon.ts";
import type { Vec2 } from "../types.ts";
import type { AssumptionField } from "./assumptions.ts";

export type IssueCode =
  | "PLOT_TOO_FEW_CORNERS"
  | "PLOT_TOO_MANY_CORNERS"
  | "PLOT_ZERO_AREA"
  | "PLOT_SELF_INTERSECTS"
  | "PLOT_REPEATED_CORNER"
  | "PLOT_OUT_OF_RANGE"
  | "FRONTAGE_EDGE_INVALID"
  | "ROAD_WIDTH_MISSING"
  | "ASSUMPTION_OUT_OF_RANGE"
  // Set by the UI shell, never by evaluate(): results wait for these.
  | "ROAD_WIDTH_UNCONFIRMED"
  | "ZONE_READING";

export interface InputIssue {
  code: IssueCode;
  message: string;
  /** The assumption at fault, for ASSUMPTION_OUT_OF_RANGE (shown next to that field). */
  field?: AssumptionField;
}

/** data-model.md Scenario.plot: 3–100 corners (CHK024). */
export const MAX_CORNERS = 100;
const MIN_AREA_M2 = 1e-6;
/** Corners closer than this are the same spot. */
const SAME_SPOT_M = 1e-6;
/** 10,000 km from the plot's centre: far past any real plot, and well inside the range clipper2
 * can scale without throwing (it throws near 1e10 m). */
export const MAX_COORD_M = 1e7;

const ISSUE_TEXT: Record<IssueCode, string> = {
  PLOT_TOO_FEW_CORNERS: "Add at least 3 corners",
  PLOT_TOO_MANY_CORNERS: `Use at most ${String(MAX_CORNERS)} corners`,
  PLOT_ZERO_AREA: "The plot has no area; move a corner",
  PLOT_SELF_INTERSECTS: "Plot edges cross; drag a corner to fix",
  PLOT_REPEATED_CORNER: "Two corners are on the same spot; drag one apart",
  PLOT_OUT_OF_RANGE: "The plot is far too large to compute; draw it again",
  FRONTAGE_EDGE_INVALID: "Pick the edge that faces the road",
  ROAD_WIDTH_MISSING: "Enter the road's right-of-way width",
  ASSUMPTION_OUT_OF_RANGE: "An assumption is out of its allowed range",
  ROAD_WIDTH_UNCONFIRMED: "Confirm the estimated road width",
  ZONE_READING: "Reading the zone map for this plot",
};

export const issue = (code: IssueCode): InputIssue => ({ code, message: ISSUE_TEXT[code] });

function isFinitePoint(p: Vec2): boolean {
  return Number.isFinite(p[0]) && Number.isFinite(p[1]);
}

function inRange(p: Vec2): boolean {
  return Math.abs(p[0]) <= MAX_COORD_M && Math.abs(p[1]) <= MAX_COORD_M;
}

/** Two corners on one spot: a zero-length edge, which a crossing check would misreport. */
function hasRepeatedCorner(points: readonly Vec2[]): boolean {
  return points.some((a, i) =>
    points.slice(i + 1).some((b) => Math.hypot(b[0] - a[0], b[1] - a[1]) < SAME_SPOT_M),
  );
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
  if (!points.every(isFinitePoint)) return [issue("PLOT_ZERO_AREA")];
  if (!points.every(inRange)) return [issue("PLOT_OUT_OF_RANGE")];
  if (isFlat(points)) return [issue("PLOT_ZERO_AREA")];
  if (hasRepeatedCorner(points)) return [issue("PLOT_REPEATED_CORNER")];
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
