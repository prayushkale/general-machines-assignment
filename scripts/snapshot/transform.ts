// Pure helpers for the site-data snapshot (T057). No I/O here, so they are unit-tested.

/** Assumed storey height for every neighbour (research R6). */
export const STOREY_M = 3.5;
/** Storeys assumed when no source knows the height (research R6, FR-041). */
export const ESTIMATE_STOREYS = 3;
const MAX_STOREYS = 150;

/**
 * Privacy whitelist (contracts/site-data.md, binding): the BMA building layer also holds owner,
 * tax ID, resident and address fields. Only these are ever requested: the id the pages are
 * ordered by and the storey count (nothing else is used).
 */
export const BMA_BUILDING_FIELDS = ["OBJECTID", "BL_NSTOREY"] as const;

export type HeightSource = "bma" | "osm" | "estimate";
export type BBox = readonly [west: number, south: number, east: number, north: number];

function positiveNumber(text: string | undefined): number | null {
  if (text === undefined) return null;
  const n = Number.parseFloat(text);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Height in metres and where it came from: BMA storeys (1–150) × 3.5 m, else OSM `height`, else
 * OSM `building:levels` × 3.5 m, else 3 storeys × 3.5 m (research R6).
 */
export function pickHeight(
  bmaStoreys: unknown,
  osmTags: Readonly<Record<string, string>> | undefined,
): { h: number; hs: HeightSource } {
  if (
    typeof bmaStoreys === "number" &&
    Number.isInteger(bmaStoreys) &&
    bmaStoreys >= 1 &&
    bmaStoreys <= MAX_STOREYS
  ) {
    return { h: bmaStoreys * STOREY_M, hs: "bma" };
  }
  const height = positiveNumber(osmTags?.["height"]);
  if (height !== null) return { h: height, hs: "osm" };
  const levels = positiveNumber(osmTags?.["building:levels"]);
  if (levels !== null) return { h: levels * STOREY_M, hs: "osm" };
  return { h: ESTIMATE_STOREYS * STOREY_M, hs: "estimate" };
}

/** An ArcGIS REST query URL: GeoJSON in WGS84, the named fields only, one page from `offset`. */
export function arcgisQueryUrl(
  layerUrl: string,
  q: { outFields: readonly string[]; bbox?: BBox; offset: number; maxAllowableOffset?: number },
): string {
  const url = new URL(`${layerUrl}/query`);
  const p = url.searchParams;
  p.set("where", "1=1");
  p.set("outFields", q.outFields.join(","));
  p.set("returnGeometry", "true");
  p.set("outSR", "4326");
  p.set("f", "geojson");
  p.set("orderByFields", "OBJECTID");
  p.set("resultOffset", String(q.offset));
  if (q.maxAllowableOffset !== undefined) {
    p.set("maxAllowableOffset", String(q.maxAllowableOffset));
  }
  if (q.bbox) {
    p.set("geometry", q.bbox.join(","));
    p.set("geometryType", "esriGeometryEnvelope");
    p.set("inSR", "4326");
    p.set("spatialRel", "esriSpatialRelIntersects");
  }
  return url.toString();
}

const M_PER_DEG_LAT = 111_320;

/** The box around all points, widened by `marginM` metres on every side. */
export function bboxAround(points: readonly (readonly [number, number])[], marginM: number): BBox {
  if (points.length === 0) throw new Error("bboxAround: no points (the extent would be infinite)");
  const lats = points.map((p) => p[1]);
  const lngs = points.map((p) => p[0]);
  const dLat = marginM / M_PER_DEG_LAT;
  // Use the latitude farthest from the equator, where a degree of longitude is shortest, so the
  // margin is at least `marginM` everywhere in the box.
  const dLng = dLat / Math.min(...lats.map((lat) => Math.cos((lat * Math.PI) / 180)));
  return [
    Math.min(...lngs) - dLng,
    Math.min(...lats) - dLat,
    Math.max(...lngs) + dLng,
    Math.max(...lats) + dLat,
  ];
}

/** The smallest box holding both boxes. */
export function unionBBox(a: BBox, b: BBox): BBox {
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

/** Round every number in nested coordinate arrays to 7 decimals (about 1 cm). */
export function roundCoords<T>(coords: T): T {
  if (typeof coords === "number") return (Math.round(coords * 1e7) / 1e7) as T;
  if (Array.isArray(coords)) return coords.map((c: unknown) => roundCoords(c)) as T;
  return coords;
}

/** Pages one ArcGIS layer can take before the script gives up (12,472 buildings is 13). */
const MAX_ARCGIS_PAGES = 500;

/**
 * Every feature of an ArcGIS layer, page by page from `fetchPage(offset)`, until an empty page.
 * Throws on an ArcGIS error, an answer with no `features` list (a soft block or an HTML page),
 * a repeated page (the server ignores paging) or too many pages, so a bad answer can never be
 * written as a complete layer.
 */
export async function arcgisPages<F>(
  fetchPage: (offset: number) => Promise<unknown>,
  { maxPages = MAX_ARCGIS_PAGES } = {},
): Promise<F[]> {
  const all: F[] = [];
  let lastFirst: string | null = null;
  for (let page = 0; page < maxPages; page++) {
    const answer = (await fetchPage(all.length)) as { features?: unknown; error?: unknown };
    if (answer.error) throw new Error(`ArcGIS error: ${JSON.stringify(answer.error)}`);
    if (!Array.isArray(answer.features)) {
      throw new Error(
        `ArcGIS answer has no features list: ${JSON.stringify(answer).slice(0, 200)}`,
      );
    }
    const features = answer.features as F[];
    if (features.length === 0) return all;
    const first = JSON.stringify(features[0]);
    if (first === lastFirst) throw new Error("ArcGIS sent the same page twice (paging ignored)");
    lastFirst = first;
    all.push(...features);
  }
  throw new Error(`ArcGIS layer still had features after ${String(maxPages)} pages`);
}

/** The elements of an Overpass answer. Overpass reports a timeout or memory limit as HTTP 200
 * with a `remark` and partial (or no) elements: that is a failure, not a smaller city. */
export function overpassElements<E>(answer: unknown): E[] {
  const a = answer as { elements?: unknown; remark?: unknown };
  if (typeof a.remark === "string") throw new Error(`Overpass: ${a.remark}`);
  if (!Array.isArray(a.elements)) throw new Error("Overpass answer has no elements list");
  return a.elements as E[];
}

/** `list`, or an error naming `what` when it is empty (an empty layer is never committed). */
export function requireSome<T>(what: string, list: T[]): T[] {
  if (list.length === 0) throw new Error(`Got no ${what}; refusing to write an empty layer`);
  return list;
}

/** The manifest's building source: BMA is named only when BMA footprints were really used. */
export function buildingSource(bmaCount: number): "bma+osm" | "osm" {
  return bmaCount > 0 ? "bma+osm" : "osm";
}

/** The mean of a ring's corners, counting a closed ring's repeated first point once. */
export function ringCentroid(ring: readonly (readonly [number, number])[]): [number, number] {
  const [first, last] = [ring[0], ring[ring.length - 1]];
  const pts =
    ring.length > 1 && first && last && first[0] === last[0] && first[1] === last[1]
      ? ring.slice(0, -1)
      : ring;
  const n = pts.length || 1;
  return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
}
