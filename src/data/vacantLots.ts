// PK-64 (spec 002 §S10): the OSM "possibly vacant" lots in the app. Nearest first from the map
// centre (AC3), and a lot's outline turned into plot corners (AC2). OSM has no "vacant" tag, so
// every lot is labelled as possibly vacant and not checked on site (AC4).
import { MAX_CORNERS, toLocal, validatePlot, type LngLat, type Vec2 } from "../domain/index.ts";
import type { VacantLotCollection } from "./schemas.ts";

export type VacantLot = VacantLotCollection["features"][number];
export type VacantKind = VacantLot["properties"]["kind"];

/** Shown everywhere a lot is (AC4). */
export const LOT_LABEL = "Possibly vacant (OpenStreetMap), not checked on site";

const REVIEW_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** PK-106 AC5: the label for lots from a file reviewed by hand on `verifiedAt`, else LOT_LABEL. */
export function lotLabel(verifiedAt: string | undefined): string {
  const at = verifiedAt === undefined ? NaN : Date.parse(verifiedAt);
  if (Number.isNaN(at)) return LOT_LABEL;
  return `Checked on satellite/Street View (${REVIEW_DATE.format(at)}); confirm on site`;
}

const KIND_LABELS: Record<VacantKind, string> = {
  construction: "Construction site",
  "building-construction": "Building under construction",
  brownfield: "Disused land (brownfield)",
  greenfield: "Land set for building (greenfield)",
};

export const lotKindLabel = (kind: VacantKind): string => KIND_LABELS[kind];

/** The outer ring's corners, without the repeated closing point. */
function ringOf(lot: VacantLot): LngLat[] {
  const ring = lot.geometry.coordinates[0] ?? [];
  const [first, last] = [ring[0], ring[ring.length - 1]];
  const open =
    ring.length > 1 && first && last && first[0] === last[0] && first[1] === last[1]
      ? ring.slice(0, -1)
      : ring;
  return open.map(([lng, lat]): LngLat => [lng, lat]);
}

/** The mean of the lot's corners. */
export function lotCentre(lot: VacantLot): LngLat {
  const pts = ringOf(lot);
  const n = pts.length || 1;
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
}

const M_PER_DEG_LAT = 111_320;

/** Indices of `lots.features`, nearest first from `centre` (ties by id, so the order is stable). */
export function nearestFirst(lots: VacantLotCollection, centre: LngLat): number[] {
  const kx = M_PER_DEG_LAT * Math.cos((centre[1] * Math.PI) / 180);
  const dist = lots.features.map((lot) => {
    const [lng, lat] = lotCentre(lot);
    return Math.hypot((lng - centre[0]) * kx, (lat - centre[1]) * M_PER_DEG_LAT);
  });
  return lots.features
    .map((_, i) => i)
    .sort(
      (a, b) =>
        (dist[a] ?? 0) - (dist[b] ?? 0) ||
        (lots.features[a]?.properties.id ?? 0) - (lots.features[b]?.properties.id ?? 0),
    );
}

/** Corners closer than this to the line between their neighbours are dropped: OSM outlines carry
 * extra points along straight edges, and each would be a peg to drag. */
const STRAIGHT_TOLERANCE_M = 1;

function offLine(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/**
 * The lot's outline as plot corners (AC2): the closing point dropped, then, one at a time, the
 * corner that sits closest to the line between its neighbours, while that is under 1 m or there
 * are more than MAX_CORNERS. Null when the result is not a valid plot (e.g. the outline crosses
 * itself); `lotProblem` says why.
 */
export function lotCorners(lot: VacantLot): LngLat[] | null {
  const ring = ringOf(lot);
  if (ring.length < 3) return null;
  const { local } = toLocal(ring);
  const keep = ring.map((_, i) => i);
  const deviation = (k: number) => {
    const n = keep.length;
    const at = (j: number) => local[keep[(j + n) % n] as number] as Vec2;
    return offLine(at(k), at(k - 1), at(k + 1));
  };
  while (keep.length > 3) {
    let worst = 0;
    let least = Infinity;
    for (let k = 0; k < keep.length; k++) {
      const d = deviation(k);
      if (d < least) [worst, least] = [k, d];
    }
    if (least >= STRAIGHT_TOLERANCE_M && keep.length <= MAX_CORNERS) break;
    keep.splice(worst, 1);
  }
  const corners = keep.map((i) => ring[i] as LngLat);
  return validatePlot(corners).length === 0 ? corners : null;
}

/** Why the lot cannot be used as a plot, in plain English; null when it can. */
export function lotProblem(lot: VacantLot): string | null {
  if (lotCorners(lot) !== null) return null;
  const crosses = validatePlot(ringOf(lot)).some((i) => i.code === "PLOT_SELF_INTERSECTS");
  return crosses
    ? "This lot's outline crosses itself, so it can't be used as a plot. Draw the plot instead."
    : "This lot's outline can't be used as a plot. Draw the plot instead.";
}
