// Site queries for the stage (Story 5 AC2, AC3): which neighbours stand on the plot (hidden: the
// site is assumed cleared), and how many shown heights come from map data versus the estimate.
import { areaPathsD, FillRule, intersectD, unionD, type PathsD } from "clipper2-ts";
import { toLngLat, toLocal, type LngLat } from "../domain/index.ts";
import type { BuildingCollection } from "./schemas.ts";

/** A building at least this share on the plot is treated as standing on it. A neighbour that
 * only grazes the plot line (survey misalignment) stays. */
const ON_PLOT_SHARE = 0.5;

export function buildingsInPlot(
  buildings: BuildingCollection,
  plot: readonly LngLat[],
): Set<number> {
  const { origin, local } = toLocal(plot);
  // Metres per degree about the plot (the same equirectangular projection as the domain, R11).
  const [lng1, lat1] = toLngLat(origin, [1, 1]);
  const kx = 1 / (lng1 - origin[0]);
  const ky = 1 / (lat1 - origin[1]);
  const toPath = (ring: readonly (readonly number[])[]) =>
    ring.map(([lng = 0, lat = 0]) => ({ x: (lng - origin[0]) * kx, y: (lat - origin[1]) * ky }));

  const plotPaths: PathsD = [local.map(([x, y]) => ({ x, y }))];
  const xs = local.map((p) => p[0]);
  const ys = local.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];

  const hidden = new Set<number>();
  for (const f of buildings.features) {
    const polygons =
      f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    const paths: PathsD = polygons.flatMap((rings) => rings.map(toPath));
    const pts = paths.flat();
    // Cheap reject: no overlap of bounding boxes.
    if (
      pts.every((p) => p.x < minX) ||
      pts.every((p) => p.x > maxX) ||
      pts.every((p) => p.y < minY) ||
      pts.every((p) => p.y > maxY)
    ) {
      continue;
    }
    // Union first so rings come out with consistent winding (holes subtract, whatever the
    // source's ring order).
    const total = Math.abs(areaPathsD(unionD(paths, FillRule.EvenOdd, 3)));
    if (total === 0) continue;
    const onPlot = Math.abs(areaPathsD(intersectD(paths, plotPaths, FillRule.EvenOdd, 3)));
    if (onPlot / total >= ON_PLOT_SHARE) hidden.add(f.properties.id);
  }
  return hidden;
}

export interface HeightCounts {
  /** Heights from map data: BMA storeys or OSM tags. */
  measured: number;
  /** The 3-storey × 3.5 m estimate (research R6). */
  estimated: number;
}

export function heightCounts(
  buildings: BuildingCollection,
  hidden: ReadonlySet<number>,
): HeightCounts {
  const counts: HeightCounts = { measured: 0, estimated: 0 };
  for (const f of buildings.features) {
    if (hidden.has(f.properties.id)) continue;
    if (f.properties.hs === "estimate") counts.estimated++;
    else counts.measured++;
  }
  return counts;
}
