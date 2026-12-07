// Site-data snapshot (T057, contracts/site-data.md). Run by a human: `pnpm snapshot`
// (`-- --extent pa5` for the whole พ.5 zone, Story 13). The BMA CityPlan GIS answers only from a
// Thai IP (TECH_RESEARCH §3.6), so run it on a Thai VPN. If the BMA building layer cannot be
// reached, buildings come from OpenStreetMap only and the manifest says so. The app never calls
// these servers: it reads the committed files in public/data.
// `pnpm snapshot -- --only vacant` (PK-64) refreshes only the OSM "possibly vacant" lots, clipped to
// the committed พ.5 zone map, and needs no Thai VPN.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import * as v from "valibot";
import {
  BuildingsSchema,
  ManifestSchema,
  RoadsSchema,
  StationsSchema,
  VacantLotsSchema,
  ZonesSchema,
  toArabicDigits,
  type BuildingCollection,
} from "../../src/data/schemas.ts";
import {
  BUILDING_TILE_RE,
  MAX_STATIC_ASSET_BYTES,
  SITE_BUDGET_GZ_BYTES,
  pruneTileEntries,
  splitBuildings,
} from "./split.ts";
import {
  BMA_BUILDING_FIELDS,
  arcgisPages,
  arcgisQueryUrl,
  unionBBox,
  bboxAround,
  buildingSource as buildingSourceFor,
  overpassElements,
  pickHeight,
  requireSome,
  ringCentroid,
  roundCoords,
  type BBox,
} from "./transform.ts";
import { mergeManifest, vacantLots, vacantQuery } from "./vacant.ts";

const BMA = "https://cityplangis.bangkok.go.th/arcgis/rest/services";
const LAYERS = {
  zones: `${BMA}/CPUD_MapService/comprehensiveplan_2556/MapServer/8`,
  buildings: `${BMA}/CPUD_MapService/Landuse_Building/MapServer/0`,
  stations: `${BMA}/bma/ComprehensivePlan/MapServer/1`,
};
/** Public Overpass mirrors, tried in turn (the main one often answers 502/504 under load). */
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];
const BMA_LICENCE =
  "© สำนักการวางผังและพัฒนาเมือง กรุงเทพมหานคร (BMA Department of City Planning and Urban Development)";
const OSM_LICENCE = "© OpenStreetMap contributors, ODbL 1.0";
/** Neighbours around the preset (Story 5 decision, 2026-12-06): preset + 600 m. Since PK-57 the
 * only preset is the Ratchadamri example. */
const PRESET_MARGIN_M = 600;
/** The whole zone (Story 13): its bounding box + 500 m (contracts/site-data.md). */
const ZONE_MARGIN_M = 500;
/** About 0.5 m in degrees: the zone outlines are simplified to this (contracts/site-data.md). */
const ZONE_SIMPLIFY_DEG = 0.0000045;
const OUT = new URL("../../public/data/", import.meta.url);
const HEADERS = { "User-Agent": "buildable-bangkok-snapshot/1.0" };

type Pos = [number, number];
type Manifest = v.InferOutput<typeof ManifestSchema>;
type Geometry =
  { type: "Polygon"; coordinates: Pos[][] } | { type: "MultiPolygon"; coordinates: Pos[][][] };
interface GeoFeature {
  properties: Record<string, unknown> | null;
  geometry: Geometry | null;
}

const log = (msg: string) => {
  process.stdout.write(`${msg}\n`);
};

/** Overpass's own query limit, and how long the client waits (a little longer, so a heavy but
 * successful query is not cut off and retried). */
const OVERPASS_QUERY_S = 180;
const OVERPASS_WAIT_MS = (OVERPASS_QUERY_S + 30) * 1000;

async function getJson(
  url: string,
  init?: { method: "POST"; body: URLSearchParams },
  timeoutMs = 120_000,
): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    headers: HEADERS,
    // Never follow a redirect: it could move the request off https or to another host.
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${String(res.status)} from ${url}`);
  return res.json();
}

/** Every feature of an ArcGIS layer query, page by page (maxRecordCount 1000). */
async function arcgisAll(
  layer: string,
  q: { outFields: readonly string[]; bbox?: BBox; maxAllowableOffset?: number },
): Promise<GeoFeature[]> {
  const name = layer.split("/services/")[1] ?? layer;
  try {
    return await arcgisPages<GeoFeature>(async (offset) => {
      log(`  ${name}: ${String(offset)}`);
      return getJson(arcgisQueryUrl(layer, { ...q, offset }));
    });
  } catch (error) {
    throw new Error(`${name}: ${String(error)}`, { cause: error });
  }
}

/** The fields a layer really has, so a renamed field fails loudly instead of writing nulls. */
async function assertFields(layer: string, fields: readonly string[]): Promise<void> {
  const info = (await getJson(`${layer}?f=pjson`)) as { fields?: { name: string }[] };
  const have = new Set((info.fields ?? []).map((f) => f.name));
  const missing = fields.filter((f) => !have.has(f));
  if (missing.length > 0) throw new Error(`${layer} has no field(s) ${missing.join(", ")}`);
}

/** An ArcGIS attribute as trimmed text ("" when missing). */
const text = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value).trim() : "";

const polygonsOf = (g: Geometry): Pos[][][] =>
  g.type === "Polygon" ? [g.coordinates] : g.coordinates;

const centroidOf = (g: Geometry): Pos => ringCentroid(polygonsOf(g)[0]?.[0] ?? []);

function bboxOf(g: Geometry): BBox {
  const pts = polygonsOf(g).flat(2);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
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

const contains = (g: Geometry, p: Pos) =>
  polygonsOf(g).some(
    ([outer, ...holes]) => !!outer && inRing(p, outer) && !holes.some((h) => inRing(p, h)),
  );

/** A coarse grid so "which footprint holds this point" does not scan every building. */
function gridIndex<T extends { geometry: Geometry }>(items: T[], cell = 0.001) {
  const cells = new Map<string, T[]>();
  const key = (x: number, y: number) =>
    `${String(Math.floor(x / cell))}:${String(Math.floor(y / cell))}`;
  for (const item of items) {
    const [w, s, e, n] = bboxOf(item.geometry);
    for (let x = Math.floor(w / cell); x <= Math.floor(e / cell); x++) {
      for (let y = Math.floor(s / cell); y <= Math.floor(n / cell); y++) {
        const k = `${String(x)}:${String(y)}`;
        cells.set(k, [...(cells.get(k) ?? []), item]);
      }
    }
  }
  return (p: Pos) => (cells.get(key(p[0], p[1])) ?? []).find((i) => contains(i.geometry, p));
}

interface OsmWay {
  type: "way";
  id: number;
  tags?: Record<string, string>;
  geometry?: { lat: number; lon: number }[];
}

async function overpass(query: string): Promise<OsmWay[]> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2 * OVERPASS.length; attempt++) {
    const endpoint = OVERPASS[attempt % OVERPASS.length] ?? "";
    try {
      const body = new URLSearchParams({ data: query });
      const answer = await getJson(endpoint, { method: "POST", body }, OVERPASS_WAIT_MS);
      return overpassElements<OsmWay>(answer).filter((e) => (e.geometry?.length ?? 0) >= 2);
    } catch (error) {
      lastError = error;
      log(`  Overpass attempt ${String(attempt + 1)} failed (${String(error)})`);
      if (attempt + 1 < 2 * OVERPASS.length) await new Promise((r) => setTimeout(r, 5_000));
    }
  }
  throw lastError;
}

const ovBox = ([w, s, e, n]: BBox) => `${String(s)},${String(w)},${String(n)},${String(e)}`;
const wayCoords = (w: OsmWay): Pos[] => (w.geometry ?? []).map((g) => [g.lon, g.lat]);

/** The Ratchadamri example (the only preset since PK-57) + 600 m. */
function presetExtent(): BBox {
  const presets = JSON.parse(
    readFileSync(new URL("../../src/data/presets.json", import.meta.url), "utf8"),
  ) as { plot: Pos[] }[];
  return bboxAround(
    presets.flatMap((p) => p.plot),
    PRESET_MARGIN_M,
  );
}

interface Written {
  path: string;
  source: string;
  layer: string;
  licence: string;
  featureCount: number;
  bytes: Buffer;
  /** Present on building tiles so the manifest carries their bbox for lazy selection (PK-50). */
  bbox?: [number, number, number, number];
}

function encode(
  path: string,
  schema: v.GenericSchema,
  data: { type: "FeatureCollection"; bbox?: BBox; features: unknown[] },
  meta: Omit<Written, "path" | "featureCount" | "bytes" | "bbox"> & {
    recordBBox?: boolean;
  },
): Written {
  const r = v.safeParse(schema, data);
  if (!r.success) {
    throw new Error(
      `${path} fails its schema: ${JSON.stringify(r.issues[0].path?.map((p) => p.key))} ${r.issues[0].message}`,
    );
  }
  const { recordBBox, ...rest } = meta;
  return {
    path,
    ...rest,
    featureCount: data.features.length,
    bytes: Buffer.from(JSON.stringify(data)),
    ...(recordBBox && data.bbox
      ? { bbox: [data.bbox[0], data.bbox[1], data.bbox[2], data.bbox[3]] }
      : {}),
  };
}

/** Encodes `buildings` as either one file (when within 2.5 MB gz with `roadsBytes` and under
 * Cloudflare's 25 MiB asset limit) or a preset slice + lazy-loaded tiles (Story 13 AC2). */
function encodeBuildings(
  buildings: BuildingCollection,
  roadsBytes: Buffer,
  meta: Omit<Written, "path" | "featureCount" | "bytes" | "bbox">,
): Written[] {
  const single = encode("site-buildings.geojson", BuildingsSchema, buildings, meta);
  const combinedGz = gzipSync(single.bytes).length + gzipSync(roadsBytes).length;
  if (combinedGz <= SITE_BUDGET_GZ_BYTES && single.bytes.length < MAX_STATIC_ASSET_BYTES) {
    return [single];
  }
  log(
    `Site data is ${(combinedGz / 1e6).toFixed(2)} MB gzipped (${(single.bytes.length / 1e6).toFixed(2)} MB raw); splitting buildings into preset + lazy tiles…`,
  );
  const { preset, tiles } = splitBuildings(buildings, presetExtent());
  requireSome("preset buildings after split", preset.features);
  const presetWritten = encode("site-buildings.geojson", BuildingsSchema, preset, meta);
  const splitInitialGz = gzipSync(presetWritten.bytes).length + gzipSync(roadsBytes).length;
  if (splitInitialGz > SITE_BUDGET_GZ_BYTES) {
    throw new Error(
      `Split initial site data is still ${(splitInitialGz / 1e6).toFixed(2)} MB gzipped (> 2.50 MB)`,
    );
  }
  return [
    presetWritten,
    ...tiles.map((t) => encode(t.path, BuildingsSchema, t.data, { ...meta, recordBBox: true })),
  ];
}

/** The OSM "possibly vacant" lots whose centre lies in พ.5 (PK-64, spec 002 §S10 AC1). */
async function vacantStep(zones: { properties: { code: string }; geometry: Geometry }[]) {
  log("OSM possibly vacant lots (Overpass), clipped to พ.5…");
  const p5 = zones
    .filter((z) => z.properties.code === "พ.5")
    .flatMap((z) => polygonsOf(z.geometry));
  const box = bboxAround(p5.flat(2), 0);
  const ways = await overpass(vacantQuery(box, OVERPASS_QUERY_S));
  const lots = vacantLots(ways, p5);
  // Few lots is fine: ship what OSM has (spec AC5). None at all is more likely a bad answer.
  requireSome("possibly vacant lots in พ.5", lots.features);
  log(`  ${String(ways.length)} ways in the box, ${String(lots.features.length)} in พ.5`);
  return encode("vacant-lots.geojson", VacantLotsSchema, lots, {
    source: "osm",
    layer:
      "OSM Overpass way[landuse~brownfield|greenfield|construction] + way[building=construction], centre in พ.5",
    licence: OSM_LICENCE,
  });
}

/** Writes the files and the manifest; entries for files not written this run are kept.
 * Validates existing `manifest.json` and Cloudflare's 25 MiB per-file limit before mutating disk.
 * When `replaceBuildingTiles` is set (any run writing `site-buildings.geojson`), stale tile
 * files on disk and in `manifest.json` are pruned first. */
function writeAll(written: Written[], fetchedAt: string, { replaceBuildingTiles = false } = {}) {
  for (const w of written) {
    if (w.bytes.length >= MAX_STATIC_ASSET_BYTES) {
      throw new Error(
        `${w.path} is ${(w.bytes.length / 1e6).toFixed(2)} MB raw (Cloudflare asset limit is 25 MiB)`,
      );
    }
  }
  // Only a missing manifest starts a new one; a broken one stops the run BEFORE mutating disk,
  // so a partial run can never drop entries or leave half-written data behind (Stage 9).
  let existing: Manifest["files"] = [];
  let text: string | null = null;
  try {
    text = readFileSync(new URL("manifest.json", OUT), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    log("  No manifest.json yet; writing a new one.");
  }
  if (text !== null) existing = v.parse(ManifestSchema, JSON.parse(text)).files;
  const baseExisting = replaceBuildingTiles ? pruneTileEntries(existing) : existing;
  const manifest = {
    files: mergeManifest(
      baseExisting,
      written.map((w) => ({
        path: w.path,
        bytes: w.bytes.length,
        sha256: createHash("sha256").update(w.bytes).digest("hex"),
        source: w.source,
        layer: w.layer,
        fetchedAt,
        licence: w.licence,
        featureCount: w.featureCount,
        ...(w.bbox ? { bbox: w.bbox } : {}),
      })),
    ),
  };
  mkdirSync(OUT, { recursive: true });
  if (replaceBuildingTiles) {
    const keep = new Set(written.map((w) => w.path));
    for (const file of readdirSync(OUT)) {
      if (BUILDING_TILE_RE.test(file) && !keep.has(file)) rmSync(new URL(file, OUT));
    }
  }
  for (const w of written) writeFileSync(new URL(w.path, OUT), w.bytes);
  writeFileSync(new URL("manifest.json", OUT), `${JSON.stringify(manifest, null, 2)}\n`);
  log("\nWritten to public/data:");
  for (const w of written) {
    log(
      `  ${w.path}: ${String(w.featureCount)} features, ${(w.bytes.length / 1e6).toFixed(2)} MB, ${(gzipSync(w.bytes).length / 1e6).toFixed(2)} MB gzipped (${w.source})`,
    );
  }
}

async function main() {
  const extentArg =
    process.argv.find((a) => a.startsWith("--extent="))?.split("=")[1] ??
    (process.argv.includes("--extent")
      ? process.argv[process.argv.indexOf("--extent") + 1]
      : undefined);
  if (process.argv.includes("--extent") && extentArg === undefined) {
    throw new Error('Missing value for --extent (supported: "presets", "pa5")');
  }
  if (extentArg !== undefined && extentArg !== "pa5" && extentArg !== "presets") {
    throw new Error(`Unknown --extent ${extentArg} (supported: "presets", "pa5")`);
  }
  const extentMode = extentArg ?? "presets";
  const fetchedAt = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const written: Written[] = [];

  const only =
    process.argv.find((a) => a.startsWith("--only="))?.split("=")[1] ??
    (process.argv.includes("--only")
      ? process.argv[process.argv.indexOf("--only") + 1]
      : undefined);
  if (only === "vacant") {
    const committed = v.parse(
      ZonesSchema,
      JSON.parse(readFileSync(new URL("zones-2556.geojson", OUT), "utf8")),
    );
    writeAll([await vacantStep(committed.features)], fetchedAt);
    return;
  }
  if (only === "split") {
    const manifest = v.parse(
      ManifestSchema,
      JSON.parse(readFileSync(new URL("manifest.json", OUT), "utf8")),
    );
    const meta = manifest.files.find((f) => f.path === "site-buildings.geojson");
    if (!meta) throw new Error("manifest.json has no site-buildings.geojson entry");
    const buildingsRaw = readFileSync(new URL("site-buildings.geojson", OUT));
    const roadsRaw = readFileSync(new URL("site-roads.geojson", OUT));
    const combinedGz = gzipSync(buildingsRaw).length + gzipSync(roadsRaw).length;
    if (combinedGz <= SITE_BUDGET_GZ_BYTES) {
      log(
        `Already within 2.50 MB gzipped (${(combinedGz / 1e6).toFixed(2)} MB); nothing to split.`,
      );
      return;
    }
    const buildings = v.parse(BuildingsSchema, JSON.parse(buildingsRaw.toString("utf8")));
    const splitWritten = encodeBuildings(buildings, roadsRaw, {
      source: meta.source,
      layer: meta.layer,
      licence: meta.licence,
    });
    writeAll(splitWritten, meta.fetchedAt, { replaceBuildingTiles: true });
    return;
  }
  if (only !== undefined) {
    throw new Error(`Unknown --only ${only} (supported: "vacant", "split")`);
  }

  log("Zones (BMA comprehensiveplan_2556/8, city-wide)…");
  const zoneFields = ["LUP_ZONE", "LUP_SUBZON", "LUP_FAR", "LUP_OSR"];
  await assertFields(LAYERS.zones, zoneFields);
  const zonesRaw = await arcgisAll(LAYERS.zones, {
    outFields: zoneFields,
    maxAllowableOffset: ZONE_SIMPLIFY_DEG,
  });
  const zones = requireSome("zones", zonesRaw)
    .filter((f): f is GeoFeature & { geometry: Geometry } => f.geometry !== null)
    .map((f) => ({
      type: "Feature" as const,
      properties: {
        code: toArabicDigits(text(f.properties?.["LUP_ZONE"])),
        subZone: toArabicDigits(text(f.properties?.["LUP_SUBZON"])),
        far: Number(f.properties?.["LUP_FAR"] ?? 0),
        osr: Number(f.properties?.["LUP_OSR"] ?? 0),
      },
      geometry: roundCoords(f.geometry),
    }));
  written.push(
    encode(
      "zones-2556.geojson",
      ZonesSchema,
      { type: "FeatureCollection", features: zones },
      {
        source: "bma",
        layer: "CPUD_MapService/comprehensiveplan_2556/MapServer/8",
        licence: BMA_LICENCE,
      },
    ),
  );

  const extent: BBox =
    extentMode === "pa5"
      ? // The zone + 500 m, and always the example plot + 600 m too (PK-57 AC3).
        unionBBox(
          bboxAround(
            zones
              .filter((z) => z.properties.code === "พ.5")
              .flatMap((z) => polygonsOf(z.geometry).flat(2)),
            ZONE_MARGIN_M,
          ),
          presetExtent(),
        )
      : presetExtent();
  log(`Extent (${extentMode}): ${extent.map((n) => n.toFixed(5)).join(", ")}`);

  log("Stations (BMA 500 m buffers)…");
  await assertFields(LAYERS.stations, ["STA_NAME", "STA_TYPE"]);
  const stations = requireSome(
    "stations",
    await arcgisAll(LAYERS.stations, { outFields: ["STA_NAME", "STA_TYPE"] }),
  )
    .filter((f): f is GeoFeature & { geometry: Geometry } => f.geometry !== null)
    .map((f) => ({
      type: "Feature" as const,
      properties: {
        name: text(f.properties?.["STA_NAME"]),
        type: text(f.properties?.["STA_TYPE"]),
      },
      geometry: roundCoords(f.geometry),
    }));
  written.push(
    encode(
      "stations-500m.geojson",
      StationsSchema,
      { type: "FeatureCollection", features: stations },
      {
        source: "bma",
        layer: "bma/ComprehensivePlan/MapServer/1",
        licence: BMA_LICENCE,
      },
    ),
  );

  log("BMA buildings (Landuse_Building/0, whitelisted fields only)…");
  let bma: (GeoFeature & { geometry: Geometry })[] = [];
  try {
    await assertFields(LAYERS.buildings, BMA_BUILDING_FIELDS);
    bma = (
      await arcgisAll(LAYERS.buildings, { outFields: BMA_BUILDING_FIELDS, bbox: extent })
    ).filter((f): f is GeoFeature & { geometry: Geometry } => f.geometry !== null);
  } catch (error) {
    log(`  BMA buildings unavailable (${String(error)}).`);
  }
  // The manifest names BMA only if BMA footprints were really used (an empty answer is not BMA).
  const buildingSource = buildingSourceFor(bma.length);
  if (buildingSource === "osm") log("  Using OpenStreetMap only for buildings.");

  log("OSM buildings and roads (Overpass)…");
  const osmBuildings = requireSome(
    "OSM buildings",
    await overpass(
      `[out:json][timeout:${String(OVERPASS_QUERY_S)}];way["building"](${ovBox(extent)});out geom;`,
    ),
  )
    .map((w) => ({
      tags: w.tags ?? {},
      geometry: { type: "Polygon" as const, coordinates: [wayCoords(w)] },
    }))
    .filter((b) => (b.geometry.coordinates[0]?.length ?? 0) >= 4);
  const roadsRaw = requireSome(
    "OSM roads",
    await overpass(
      `[out:json][timeout:${String(OVERPASS_QUERY_S)}];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|(motorway|trunk|primary|secondary|tertiary)_link)$"](${ovBox(extent)});out geom;`,
    ),
  );
  log(`  OSM: ${String(osmBuildings.length)} buildings, ${String(roadsRaw.length)} road ways`);

  // BMA footprints first (official storeys); OSM tags fill unknown heights; OSM footprints fill
  // buildings the 2019 survey lacks (centroid in no BMA footprint).
  const osmAt = gridIndex(
    osmBuildings.filter((b) => b.tags["height"] ?? b.tags["building:levels"]),
  );
  const bmaAt = gridIndex(bma);
  const buildings = [
    ...bma.map((f) => ({
      geometry: f.geometry,
      ...pickHeight(f.properties?.["BL_NSTOREY"], osmAt(centroidOf(f.geometry))?.tags),
    })),
    ...osmBuildings
      .filter((b) => !bmaAt(centroidOf(b.geometry)))
      .map((b) => ({ geometry: b.geometry, ...pickHeight(undefined, b.tags) })),
  ].map((b, i) => ({
    type: "Feature" as const,
    properties: { id: i + 1, h: Math.round(b.h * 10) / 10, hs: b.hs },
    geometry: roundCoords(b.geometry),
  }));
  const thai = /[฀-๿]/;
  const roads = roadsRaw.map((w, i) => {
    const t = w.tags ?? {};
    const name = t["name:en"] ?? (t["name"] && !thai.test(t["name"]) ? t["name"] : undefined);
    const nameTh = t["name:th"] ?? (t["name"] && thai.test(t["name"]) ? t["name"] : undefined);
    const lanes = Number.parseInt(t["lanes"] ?? "", 10);
    return {
      type: "Feature" as const,
      properties: {
        id: i + 1,
        ...(name ? { name } : {}),
        ...(nameTh ? { nameTh } : {}),
        ...(lanes >= 1 ? { lanes, ls: "osm" as const } : {}),
      },
      geometry: { type: "LineString" as const, coordinates: roundCoords(wayCoords(w)) },
    };
  });
  const roadsWritten = encode(
    "site-roads.geojson",
    RoadsSchema,
    { type: "FeatureCollection", bbox: extent, features: roads },
    {
      source: "osm",
      layer: "OSM Overpass way[highway]",
      licence: OSM_LICENCE,
    },
  );
  written.push(
    ...encodeBuildings(
      {
        type: "FeatureCollection",
        bbox: [extent[0], extent[1], extent[2], extent[3]],
        features: buildings,
      },
      roadsWritten.bytes,
      {
        source: buildingSource,
        layer:
          buildingSource === "osm"
            ? "OSM Overpass way[building]"
            : "CPUD_MapService/Landuse_Building/MapServer/0 + OSM Overpass way[building]",
        licence: buildingSource === "osm" ? OSM_LICENCE : `${BMA_LICENCE}; ${OSM_LICENCE}`,
      },
    ),
    roadsWritten,
  );

  written.push(await vacantStep(zones));
  writeAll(written, fetchedAt, { replaceBuildingTiles: true });

  const counts = { bma: 0, osm: 0, estimate: 0 };
  for (const b of buildings) counts[b.properties.hs]++;
  log(
    `  Heights: ${String(counts.bma)} BMA, ${String(counts.osm)} OSM, ${String(counts.estimate)} estimated`,
  );
  if (buildingSource === "osm") {
    log(
      "\n⚠ WARNING: no BMA buildings were used (BMA answers only from a Thai IP). Heights are\n" +
        "  OpenStreetMap or estimates only. Connect a Thai VPN and run again for official storeys.",
    );
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`Snapshot failed: ${String(error)}\n`);
  process.exit(1);
});
