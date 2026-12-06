// Pure helpers for the site-data snapshot (T057). No I/O here, so they are unit-tested.

/** Assumed storey height for every neighbour (research R6). */
export const STOREY_M = 3.5;
/** Storeys assumed when no source knows the height (research R6, FR-041). */
export const ESTIMATE_STOREYS = 3;
const MAX_STOREYS = 150;

/**
 * Privacy whitelist (contracts/site-data.md, binding): the BMA building layer also holds owner,
 * tax ID, resident and address fields. Only these are ever requested.
 */
export const BMA_BUILDING_FIELDS = ["OBJECTID", "BL_NSTOREY", "BL_TYPE", "BL_ACT_CODE"] as const;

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

/** Round every number in nested coordinate arrays to 7 decimals (about 1 cm). */
export function roundCoords<T>(coords: T): T {
  if (typeof coords === "number") return (Math.round(coords * 1e7) / 1e7) as T;
  if (Array.isArray(coords)) return coords.map((c: unknown) => roundCoords(c)) as T;
  return coords;
}
