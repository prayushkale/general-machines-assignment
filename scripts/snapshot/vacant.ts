// PK-64 (spec 002 §S10 AC1): the pure parts of the "possibly vacant" lots snapshot. OpenStreetMap
// has no "vacant" tag; the closest are disused land (landuse=brownfield), land set for building
// (landuse=greenfield), construction sites (landuse=construction) and buildings under
// construction (building=construction), per MAP_VIEWS_RESEARCH.md §5a. Only lots whose centre
// lies in the พ.5 zone are kept. No I/O here, so it is unit-tested; run.ts does the fetching.
import { ringCentroid, roundCoords, type BBox } from "./transform.ts";

type Pos = [number, number];

export const VACANT_KINDS = [
  "brownfield",
  "greenfield",
  "construction",
  "building-construction",
] as const;
export type VacantKind = (typeof VACANT_KINDS)[number];

const LANDUSE: ReadonlySet<string> = new Set(["brownfield", "greenfield", "construction"]);

/** The vacant kind a way's tags say, or null. A land use wins over a building tag. */
export function vacantKind(tags: Readonly<Record<string, string>> | undefined): VacantKind | null {
  const landuse = tags?.["landuse"];
  if (landuse !== undefined && LANDUSE.has(landuse)) return landuse as VacantKind;
  if (tags?.["building"] === "construction") return "building-construction";
  return null;
}

/** The Overpass query for every possibly vacant way in `[west, south, east, north]`. */
export function vacantQuery([w, s, e, n]: BBox, timeoutS: number): string {
  const box = `(${String(s)},${String(w)},${String(n)},${String(e)})`;
  return (
    `[out:json][timeout:${String(timeoutS)}];(` +
    `way["landuse"~"^(brownfield|greenfield|construction)$"]${box};` +
    `way["building"="construction"]${box};` +
    `);out geom;`
  );
}

function inRing(p: Pos, ring: readonly Pos[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] ?? [0, 0];
    const [xj, yj] = ring[j] ?? [0, 0];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** `p` lies inside one of the polygons (outer ring, minus its holes). */
export function inPolygons(p: Pos, polygons: readonly (readonly Pos[][])[]): boolean {
  return polygons.some(
    ([outer, ...holes]) => !!outer && inRing(p, outer) && !holes.some((h) => inRing(p, h)),
  );
}

export interface OsmWay {
  type: "way";
  id: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

export interface VacantLotFeature {
  type: "Feature";
  properties: { id: number; osm: string; kind: VacantKind; name?: string };
  geometry: { type: "Polygon"; coordinates: Pos[][] };
}

/**
 * The lots to commit: closed ways (at least a triangle) of a vacant kind whose centre lies in
 * `zone`, ordered by OSM id so a re-run writes the same file. Only the kind and the name are kept
 * from the tags (an operator or owner never is).
 */
export function vacantLots(
  ways: readonly OsmWay[],
  zone: readonly (readonly Pos[][])[],
): { type: "FeatureCollection"; features: VacantLotFeature[] } {
  const kept = ways
    .map((w) => ({
      w,
      kind: vacantKind(w.tags),
      ring: (w.geometry ?? []).map((g): Pos => [g.lon, g.lat]),
    }))
    .filter(({ kind, ring }) => {
      const [first, last] = [ring[0], ring[ring.length - 1]];
      const closed = !!first && !!last && first[0] === last[0] && first[1] === last[1];
      return kind !== null && closed && ring.length >= 4;
    })
    .filter(({ ring }) => inPolygons(ringCentroid(ring), zone))
    .sort((a, b) => a.w.id - b.w.id);
  return {
    type: "FeatureCollection",
    features: kept.map(({ w, kind, ring }, i) => {
      const name = w.tags?.["name:en"] ?? w.tags?.["name"];
      return {
        type: "Feature",
        properties: {
          id: i + 1,
          osm: `way/${String(w.id)}`,
          kind: kind as VacantKind,
          ...(name ? { name } : {}),
        },
        geometry: { type: "Polygon", coordinates: [roundCoords(ring)] },
      };
    }),
  };
}

/** The manifest after a run: entries for the files written now replace theirs in place; the
 * rest are kept, so a partial run (`--only vacant`) never drops another file's entry. */
export function mergeManifest<E extends { path: string }>(
  existing: readonly E[],
  written: readonly E[],
): E[] {
  const now = new Map(written.map((e) => [e.path, e]));
  const kept = existing.map((e) => now.get(e.path) ?? e);
  const have = new Set(existing.map((e) => e.path));
  return [...kept, ...written.filter((e) => !have.has(e.path))];
}
