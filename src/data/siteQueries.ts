// Questions the shell asks the site data about a drawn plot (Story 6, T066): which zone it is in
// (FR-005), which edge faces a road and how wide that road may be (FR-006, FR-007, research R5),
// and whether the whole plot is within 500 m of a rail station (FR-008). Geometry is done in the
// plot's local metres (the domain's projection, R11) with clipper2.
import { areaPathsD, differenceD, FillRule, intersectD, unionD, type PathsD } from "clipper2-ts";
import {
  distToRoads,
  estimateRoadWidth,
  RULESETS,
  suggestFrontage,
  toLngLat,
  toLocal,
  type LngLat,
  type RoadWidthSource,
  type Vec2,
  type ZoneCode,
} from "../domain/index.ts";
import type { RoadCollection, StationCollection, ZoneCollection } from "./schemas.ts";

type Position = readonly number[];
type Ring = readonly Position[];

/** Projects lng/lat to the plot's local metres, and tells whether a ring is near the plot. */
function plotFrame(plot: readonly LngLat[], marginM: number) {
  const { origin, local } = toLocal(plot);
  const [lng1, lat1] = toLngLat(origin, [1, 1]);
  const kx = 1 / (lng1 - origin[0]);
  const ky = 1 / (lat1 - origin[1]);
  const xs = local.map((p) => p[0]);
  const ys = local.map((p) => p[1]);
  const [minX, maxX] = [Math.min(...xs) - marginM, Math.max(...xs) + marginM];
  const [minY, maxY] = [Math.min(...ys) - marginM, Math.max(...ys) + marginM];
  const project = (ring: Ring): Vec2[] =>
    ring.map(([lng = 0, lat = 0]): Vec2 => [(lng - origin[0]) * kx, (lat - origin[1]) * ky]);
  /** Cheap reject on bounding boxes, in degrees so far-away rings are never projected. */
  const near = (ring: Ring): boolean => {
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [lng = 0, lat = 0] of ring) {
      const x = (lng - origin[0]) * kx;
      const y = (lat - origin[1]) * ky;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    return x1 >= minX && x0 <= maxX && y1 >= minY && y0 <= maxY;
  };
  const plotPaths: PathsD = [local.map(([x, y]) => ({ x, y }))];
  return { local, project, near, plotPaths };
}

const toPath = (pts: readonly Vec2[]) => pts.map(([x, y]) => ({ x, y }));
const area = (paths: PathsD) => Math.abs(areaPathsD(paths));

type ZoneProps = ZoneCollection["features"][number]["properties"];

/** The zone holding most of the plot's area; null when no zone polygon touches it (outside the
 * Bangkok plan area). */
export function detectZone(zones: ZoneCollection, plot: readonly LngLat[]): ZoneProps | null {
  const frame = plotFrame(plot, 0);
  let best: ZoneProps | null = null;
  let bestArea = 0;
  for (const f of zones.features) {
    const polygons =
      f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const rings = polygons.flat();
    if (!rings.some(frame.near)) continue;
    const paths: PathsD = rings.map((r) => toPath(frame.project(r)));
    const onPlot = area(intersectD(paths, frame.plotPaths, FillRule.EvenOdd, 3));
    if (onPlot > bestArea) [best, bestArea] = [f.properties, onPlot];
  }
  return best;
}

export interface ResolvedZone {
  /** The loaded ruleset to use (from `RULESETS`; falls back to `พ.5` for unloaded zones). */
  code: ZoneCode;
  /** The rules are not the plot's own (AC7: "showing … rules as a what-if"). */
  whatIf: boolean;
  /** No zone under the plot at all (outside Bangkok). */
  outside: boolean;
}

const WHAT_IF_ZONE: ZoneCode = "พ.5";
export const hasRules = (code: string): code is ZoneCode => Object.hasOwn(RULESETS, code);

/** Override, else the detected zone if its rules are loaded, else a พ.5 what-if. An override is
 * still a what-if unless it matches a detected zone with loaded rules (FR-054). */
export function resolveZone(
  detected: { code: string } | null,
  override: ZoneCode | null,
): ResolvedZone {
  if (override) {
    const own = detected !== null && detected.code === override;
    return { code: override, whatIf: !own, outside: detected === null };
  }
  if (!detected) return { code: WHAT_IF_ZONE, whatIf: true, outside: true };
  if (hasRules(detected.code)) return { code: detected.code, whatIf: false, outside: false };
  return { code: WHAT_IF_ZONE, whatIf: true, outside: false };
}

type RoadProps = RoadCollection["features"][number]["properties"];

/** Roads farther than this from every corner and edge midpoint are not suggested. */
const ROAD_SEARCH_M = 100;

/** Unnamed OSM ways near a plot are mostly driveways, service lanes and car-park aisles, so a
 * named road is preferred; unnamed ones count only when no named road is near. */
const isNamed = (p: RoadProps) => p.name !== undefined || p.nameTh !== undefined;

/** Lanes assumed for a road with no lane count when comparing widths: a typical soi. */
const UNKNOWN_LANES = 2;
const LANE_M = 3.5;
/** Footpath, setback and mapping slack between a road's kerb and the plot edge. */
const KERB_TO_EDGE_M = 8;
/** A road borders the plot when its centreline runs (on average along an edge) within half its
 * width plus a footpath of that edge: 15 m for a 4-lane road, 11.5 m for a 2-lane soi. A wide road
 * behind another lot is farther than that, so it never takes the frontage from the soi in front. */
const borderingM = (lanes: number) => (lanes * LANE_M) / 2 + KERB_TO_EDGE_M;

/** How closely the road runs along the plot's best-matching edge: the mean distance from the
 * edge's two ends and midpoint to the road (as `suggestFrontage` scores edges). */
function edgeScore(plot: readonly Vec2[], lines: readonly Vec2[][]): number {
  let best = Infinity;
  for (let i = 0; i < plot.length; i++) {
    const a = plot[i] as Vec2;
    const b = plot[(i + 1) % plot.length] as Vec2;
    const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const line of lines) {
      const one = [line];
      best = Math.min(
        best,
        (distToRoads(a, one) + distToRoads(mid, one) + distToRoads(b, one)) / 3,
      );
    }
  }
  return best;
}

export interface RoadSuggestion {
  /** Edge index in the plot as given; −1 when no road is near. */
  edge: number;
  road: RoadProps | null;
}

export function suggestRoad(roads: RoadCollection, plot: readonly LngLat[]): RoadSuggestion {
  const frame = plotFrame(plot, ROAD_SEARCH_M);
  const n = frame.local.length;
  const probes = frame.local.flatMap((a, i): Vec2[] => {
    const b = frame.local[(i + 1) % n] as Vec2;
    return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]];
  });
  const nearby: { props: RoadProps; lines: Vec2[][] }[] = [];
  for (const f of roads.features) {
    const lines =
      f.geometry.type === "LineString" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const projected = lines.filter(frame.near).map(frame.project);
    if (projected.length === 0) continue;
    if (Math.min(...probes.map((p) => distToRoads(p, projected))) > ROAD_SEARCH_M) continue;
    nearby.push({ props: f.properties, lines: projected });
  }
  const named = nearby.filter((r) => isNamed(r.props));
  const candidates = named.length > 0 ? named : nearby;
  // A corner plot faces the widest road that borders it (PK-64, spec 002 §S10 AC2), by mapped lane
  // count. A road with no count is taken as a 2-lane soi, so it is never passed over for a mapped
  // road no wider. If the widest bordering road has no count, the nearest road as before.
  const widest = candidates
    .map((r) => ({
      r,
      lanes: r.props.lanes ?? UNKNOWN_LANES,
      score: edgeScore(frame.local, r.lines),
    }))
    .filter((c) => c.score <= borderingM(c.lanes))
    .sort((a, b) => b.lanes - a.lanes || a.score - b.score)[0];
  if (widest?.r.props.lanes !== undefined) {
    return { edge: suggestFrontage(frame.local, widest.r.lines), road: widest.r.props };
  }
  const edge = suggestFrontage(
    frame.local,
    candidates.flatMap((r) => r.lines),
  );
  if (edge < 0) return { edge: -1, road: null };
  const a = frame.local[edge] as Vec2;
  const b = frame.local[(edge + 1) % n] as Vec2;
  const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let road: RoadProps | null = null;
  let bestD = Infinity;
  for (const r of candidates) {
    const d = distToRoads(mid, r.lines);
    if (d < bestD) [road, bestD] = [r.props, d];
  }
  return { edge, road };
}

export interface RoadWidthPrefill {
  roadWidthM: number | null;
  source: RoadWidthSource;
  note: string;
}

/** Why there is no road to prefill from. */
export type NoRoadReason = "none-near" | "no-site-data" | "failed";

/** The road notes for "no road found" (narration tells these apart from a found road). */
export const NO_ROAD_NOTE: Readonly<Record<NoRoadReason, string>> = {
  "none-near": "No mapped road near the plot; pick the road edge and enter the width",
  "no-site-data": "Road data unavailable; pick the road edge and enter the width",
  failed: "Couldn't read the road here; pick the edge and enter the width",
};

/** R5: a lane count gives an estimate the user must confirm; otherwise the field is empty. */
export function prefillRoadWidth(
  road: RoadProps | null,
  why: NoRoadReason = "none-near",
): RoadWidthPrefill {
  if (road === null) return { roadWidthM: null, source: "unset", note: NO_ROAD_NOTE[why] };
  if (road.lanes === undefined) {
    return {
      roadWidthM: null,
      source: "unset",
      note: "No width in the map data; enter the right-of-way",
    };
  }
  return {
    roadWidthM: estimateRoadWidth(road.lanes),
    source: "estimate",
    note: `Estimate from ${String(road.lanes)} lanes, confirm`,
  };
}

/** Less than this much of the plot outside every buffer still counts as inside (survey noise). */
const OUTSIDE_TOLERANCE_M2 = 0.5;

/** True when the whole plot lies inside the 500 m station buffers (user decision 2026-12-06:
 * a part-covered plot is not prefilled Yes, so the relaxation is never over-claimed). */
export function stationCoversPlot(stations: StationCollection, plot: readonly LngLat[]): boolean {
  const frame = plotFrame(plot, 0);
  const buffers: PathsD = [];
  for (const f of stations.features) {
    const polygons =
      f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const [outer] of polygons) {
      if (outer && frame.near(outer)) buffers.push(toPath(frame.project(outer)));
    }
  }
  if (buffers.length === 0) return false;
  const covered = unionD(buffers, FillRule.NonZero, 3);
  return area(differenceD(frame.plotPaths, covered, FillRule.NonZero, 3)) < OUTSIDE_TOLERANCE_M2;
}
