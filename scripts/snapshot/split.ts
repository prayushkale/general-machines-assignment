// PK-50 (Story 13): splits an oversized building snapshot into a small preset slice
// (`site-buildings.geojson`) plus a spatial grid of lazy-loaded tiles
// (`site-buildings-<col>-<row>.geojson`) when initial site data exceeds 2.5 MB gzipped.
// Pure helpers (no I/O) so every edge case is unit-tested.
import { BUILDING_TILE_RE, type BuildingCollection } from "../../src/data/schemas.ts";
import { unionBBox, type BBox } from "./transform.ts";

export { BUILDING_TILE_RE };

/** Initial site data (buildings + roads) kill line (contracts/site-data.md, Story 13 AC2). */
export const SITE_BUDGET_GZ_BYTES = 2_500_000;

/** Cloudflare Workers static asset per-file size limit (25 MiB). */
export const MAX_STATIC_ASSET_BYTES = 25 * 1024 * 1024;

/** 4×4 grid across the พ.5 bbox (~1.7 km × 1.4 km cells; max raw tile ~5 MB, max gz ~860 KB). */
export const DEFAULT_TILE_GRID = { cols: 4, rows: 4 } as const;

type BuildingFeature = BuildingCollection["features"][number];
type BuildingGeometry = BuildingFeature["geometry"];

/** Bounding box of a Polygon or MultiPolygon building footprint. */
export function featureBBox(geometry: BuildingGeometry): BBox {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polygons) {
    for (const ring of rings) {
      for (const [lng, lat] of ring) {
        if (lng < w) w = lng;
        if (lng > e) e = lng;
        if (lat < s) s = lat;
        if (lat > n) n = lat;
      }
    }
  }
  if (!Number.isFinite(w) || !Number.isFinite(s) || !Number.isFinite(e) || !Number.isFinite(n)) {
    throw new Error("featureBBox: building geometry has no coordinates");
  }
  return [w, s, e, n];
}

/** True when two [west, south, east, north] boxes overlap or touch on an edge. */
export function bboxesIntersect(a: BBox, b: BBox): boolean {
  return a[2] >= b[0] && a[0] <= b[2] && a[3] >= b[1] && a[1] <= b[3];
}

function intersectBBox(a: BBox, b: BBox): BBox {
  return [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
}

export interface BuildingTile {
  path: string;
  data: BuildingCollection;
}

export interface SplitBuildingsResult {
  preset: BuildingCollection;
  tiles: BuildingTile[];
}

/**
 * Splits `buildings` into:
 * - `preset`: buildings whose footprint intersects `presetBox` (loaded upfront, stays tiny),
 *   with `bbox` clamped to `buildings.bbox` so it never claims coverage beyond the snapshot.
 * - `tiles`: a `cols × rows` partition of ALL buildings across `buildings.bbox` (zero duplicates;
 *   each building goes to the cell holding its bbox centre, and each tile's bbox expands to cover
 *   every building assigned to it so straddling buildings are always found by bbox intersection).
 */
export function splitBuildings(
  buildings: BuildingCollection,
  presetBox: BBox,
  grid: { cols: number; rows: number } = DEFAULT_TILE_GRID,
): SplitBuildingsResult {
  const { cols, rows } = grid;
  if (!Number.isInteger(cols) || cols < 1 || !Number.isInteger(rows) || rows < 1) {
    throw new Error(`splitBuildings: invalid grid ${String(cols)}x${String(rows)}`);
  }
  const [W, S, E, N] = buildings.bbox;
  if (E < W || N < S) {
    throw new Error(`splitBuildings: inverted buildings bbox [${buildings.bbox.join(", ")}]`);
  }
  const dx = (E - W) / cols;
  const dy = (N - S) / rows;

  const presetBounds = bboxesIntersect(presetBox, buildings.bbox)
    ? intersectBBox(presetBox, buildings.bbox)
    : ([presetBox[0], presetBox[1], presetBox[2], presetBox[3]] as BBox);

  const presetFeatures: BuildingFeature[] = [];
  const cells: { path: string; bbox: BBox; features: BuildingFeature[] }[] = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      // Snap outer edges to E / N to prevent 1-ULP float drift on the boundary.
      const east = c === cols - 1 ? E : W + (c + 1) * dx;
      const north = r === rows - 1 ? N : S + (r + 1) * dy;
      cells.push({
        path: `site-buildings-${String(c)}-${String(r)}.geojson`,
        bbox: [W + c * dx, S + r * dy, east, north],
        features: [],
      });
    }
  }

  for (const f of buildings.features) {
    const fb = featureBBox(f.geometry);
    if (bboxesIntersect(fb, presetBounds)) presetFeatures.push(f);
    const cx = (fb[0] + fb[2]) / 2;
    const cy = (fb[1] + fb[3]) / 2;
    const col = dx === 0 ? 0 : Math.min(cols - 1, Math.max(0, Math.floor((cx - W) / dx)));
    const row = dy === 0 ? 0 : Math.min(rows - 1, Math.max(0, Math.floor((cy - S) / dy)));
    const cell = cells[col * rows + row];
    if (!cell) throw new Error(`splitBuildings: no tile for building ${String(f.properties.id)}`);
    cell.features.push(f);
    cell.bbox = unionBBox(cell.bbox, fb);
  }

  return {
    preset: {
      type: "FeatureCollection",
      bbox: [presetBounds[0], presetBounds[1], presetBounds[2], presetBounds[3]],
      features: presetFeatures,
    },
    tiles: cells.map((cell) => ({
      path: cell.path,
      data: {
        type: "FeatureCollection",
        bbox: [cell.bbox[0], cell.bbox[1], cell.bbox[2], cell.bbox[3]],
        features: cell.features,
      },
    })),
  };
}

/** Drops building-tile entries from a manifest list before writing fresh tiles (or an unsplit snapshot). */
export function pruneTileEntries<E extends { path: string }>(entries: readonly E[]): E[] {
  return entries.filter((e) => !BUILDING_TILE_RE.test(e.path));
}
