// Valibot schemas for the static site data (contracts/site-data.md, data-model.md §4, research R2).
// Feature properties use strictObject: an unexpected field (e.g. an owner or address column) is a
// schema failure, so personal data can never be loaded even if it were committed by mistake.
import * as v from "valibot";

const THAI_DIGITS = "๐๑๒๓๔๕๖๗๘๙";

/** "พ.๕-๒" → "พ.5-2" (the BMA zone map writes codes with Thai digits; the rules use Arabic). */
export function toArabicDigits(text: string): string {
  return text.replace(/[๐-๙]/g, (d) => String(THAI_DIGITS.indexOf(d)));
}

/** A finite number between `min` and `max` (JSON "1e999" parses to Infinity). */
const finiteIn = (min: number, max: number) =>
  v.pipe(v.number(), v.finite(), v.minValue(min), v.maxValue(max));
/** [longitude, latitude] in degrees. */
const Position = v.tuple([finiteIn(-180, 180), finiteIn(-90, 90)]);
const Ring = v.array(Position);
const Polygon = v.strictObject({ type: v.literal("Polygon"), coordinates: v.array(Ring) });
const MultiPolygon = v.strictObject({
  type: v.literal("MultiPolygon"),
  coordinates: v.array(v.array(Ring)),
});
const Area = v.variant("type", [Polygon, MultiPolygon]);
const Line = v.variant("type", [
  v.strictObject({ type: v.literal("LineString"), coordinates: v.array(Position) }),
  v.strictObject({ type: v.literal("MultiLineString"), coordinates: v.array(v.array(Position)) }),
]);
/** [west, south, east, north] in degrees: the extent the file covers. */
const BBox = v.pipe(
  v.tuple([finiteIn(-180, 180), finiteIn(-90, 90), finiteIn(-180, 180), finiteIn(-90, 90)]),
  v.check(([w, s, e, n]) => w <= e && s <= n, "bbox west/south must not exceed east/north"),
);

/** Filename pattern for lazily loaded building tiles (Story 13 / PK-50). */
export const BUILDING_TILE_RE = /^site-buildings-\d+-\d+\.geojson$/;

const Id = v.pipe(v.number(), v.integer(), v.minValue(1));

function collection<P extends v.GenericSchema, G extends v.GenericSchema>(props: P, geometry: G) {
  return v.strictObject({
    type: v.literal("FeatureCollection"),
    features: v.array(v.strictObject({ type: v.literal("Feature"), properties: props, geometry })),
  });
}

const BuildingProps = v.strictObject({
  id: Id,
  /** Metres. Above 0, and at most 1,000 m (the tallest building on Earth is 828 m). */
  h: v.pipe(v.number(), v.finite(), v.gtValue(0), v.maxValue(1000)),
  hs: v.picklist(["bma", "osm", "estimate"]),
});
export const BuildingsSchema = v.strictObject({
  ...collection(BuildingProps, Area).entries,
  bbox: BBox,
});

const RoadProps = v.strictObject({
  id: Id,
  name: v.optional(v.string()),
  nameTh: v.optional(v.string()),
  lanes: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
  ls: v.optional(v.picklist(["bma", "osm"])),
});
export const RoadsSchema = v.strictObject({ ...collection(RoadProps, Line).entries, bbox: BBox });

const ZoneCode = v.pipe(v.string(), v.transform(toArabicDigits));
const ZoneProps = v.strictObject({
  code: ZoneCode,
  subZone: ZoneCode,
  far: v.number(),
  osr: v.number(),
});
export const ZonesSchema = collection(ZoneProps, Area);

export const StationsSchema = collection(
  v.strictObject({ name: v.string(), type: v.string() }),
  Area,
);

/** PK-64: OSM "possibly vacant" lots in พ.5 (spec 002 §S10). `osm` is the way it came from
 * ("way/123"), for checking it on openstreetmap.org; `name` is the OSM name, if any. */
const VacantLotProps = v.strictObject({
  id: Id,
  osm: v.pipe(v.string(), v.regex(/^way\/\d+$/)),
  kind: v.picklist(["brownfield", "greenfield", "construction", "building-construction"]),
  name: v.optional(v.string()),
});
/** PK-106: `verifiedAt` is when the lots were checked by hand on satellite / Street View
 * (`?review-lots=1`, then `pnpm lots:apply`); absent while they are straight from OSM. */
export const VacantLotsSchema = v.strictObject({
  ...collection(VacantLotProps, Polygon).entries,
  verifiedAt: v.optional(v.pipe(v.string(), v.isoTimestamp())),
});

export const ManifestSchema = v.strictObject({
  files: v.array(
    v.strictObject({
      path: v.string(),
      bytes: v.pipe(v.number(), v.integer(), v.minValue(0)),
      sha256: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/)),
      source: v.string(),
      layer: v.string(),
      fetchedAt: v.pipe(v.string(), v.isoTimestamp()),
      licence: v.string(),
      featureCount: v.pipe(v.number(), v.integer(), v.minValue(0)),
      /** Present on lazily loaded building tiles (PK-50) so the loader picks tiles without fetching them. */
      bbox: v.optional(BBox),
      /** PK-106: when vacant-lots.geojson was last reviewed by hand (`pnpm lots:apply`). */
      reviewedAt: v.optional(v.pipe(v.string(), v.isoTimestamp())),
    }),
  ),
});

export type BuildingCollection = v.InferOutput<typeof BuildingsSchema>;
export type RoadCollection = v.InferOutput<typeof RoadsSchema>;
export type ZoneCollection = v.InferOutput<typeof ZonesSchema>;
export type StationCollection = v.InferOutput<typeof StationsSchema>;
export type VacantLotCollection = v.InferOutput<typeof VacantLotsSchema>;
export type Manifest = v.InferOutput<typeof ManifestSchema>;
export type SiteBBox = v.InferOutput<typeof BBox>;
