// Site-data loaders (T059, contracts/site-data.md, Story 13 / PK-50). The shell loads the initial
// committed snapshot after the first result (preset buildings + roads, <= 2.5 MB gz). When the
// snapshot is split into spatial building tiles, plots outside the preset area lazily load only
// the overlapping tiles. Any failure (missing file, bad JSON, schema failure, offline, too slow)
// gives SITE_DATA_UNAVAILABLE, and a plot the data does not reach gives SITE_OUT_OF_EXTENT: either
// way the plot, envelope and designs carry on on plain ground.
import * as v from "valibot";
import type { LngLat } from "../domain/index.ts";
import {
  BUILDING_TILE_RE,
  BuildingsSchema,
  ManifestSchema,
  RoadsSchema,
  StationsSchema,
  VacantLotsSchema,
  ZonesSchema,
  type BuildingCollection,
  type RoadCollection,
  type SiteBBox,
  type StationCollection,
  type VacantLotCollection,
  type ZoneCollection,
} from "./schemas.ts";

export { BUILDING_TILE_RE };

/** Upper bound on decoded building tiles kept in memory so exploring all of พ.5 stays lean on mobile. */
export const MAX_CACHED_TILES = 8;
const MAX_CACHED_MERGED = 4;

export interface SiteTileLoader {
  /** Full extent covered by all building tiles overlapped with roads. */
  readonly fullBBox: SiteBBox;
  /**
   * Stable cache key for the tiles intersecting `plot` + 500 m, or `null` when `plot` lies
   * outside `fullBBox` (or the selected tiles do not cover `plot` with 500 m margin).
   */
  keyForPlot: (plot: readonly LngLat[]) => string | null;
  /** Synchronous cache hit for `key` so revisiting a loaded area never flashes a loading state. */
  peekForKey: (key: string) => SiteData | undefined;
  /** Lazily fetches (and caches) the tiles named in `key`, returning a `SiteLoad` with those tiles. */
  loadForKey: (key: string, signal?: AbortSignal) => Promise<SiteLoad>;
}

export interface SiteData {
  buildings: BuildingCollection;
  roads: RoadCollection;
  /** The extent both loaded files cover (the overlap of their bboxes); a plot outside it gets no city (or loads tiles). */
  bbox: SiteBBox;
  /** Present when the snapshot was split into tiles to stay within the 2.5 MB gzipped initial budget (PK-50). */
  tiles?: SiteTileLoader;
}

/** Why there is no city: the data did not load, or it does not reach this plot. */
export type SiteUnavailableCode = "SITE_DATA_UNAVAILABLE" | "SITE_OUT_OF_EXTENT";

export type SiteLoad =
  | { status: "ok"; data: SiteData }
  | { status: "unavailable"; code: SiteUnavailableCode; reason: string };

const unavailable = (
  reason: string,
  code: SiteUnavailableCode = "SITE_DATA_UNAVAILABLE",
): SiteLoad => ({ status: "unavailable", code, reason });

/** A slow load gives up after this and shows the "could not load" chip (spec: "unavailable or
 * slow"). Generous: about 1.1 MB gzipped has to arrive, possibly on a phone. */
export const SITE_TIMEOUT_MS = 30_000;
/** The data must reach this far around every plot corner (Story 5 AC1: "about 500 m"). */
export const SITE_MARGIN_M = 500;

const normalizeBase = (base: string) => (base.endsWith("/") ? base : `${base}/`);

async function fetchChecked<S extends v.GenericSchema>(
  fetchFn: typeof fetch,
  url: string,
  schema: S,
  signal: AbortSignal,
): Promise<v.InferOutput<S>> {
  const res = await fetchFn(url, { signal });
  if (!res.ok) throw new Error(`${url}: HTTP ${String(res.status)}`);
  const r = v.safeParse(schema, await res.json());
  if (!r.success) throw new Error(`${url}: ${r.issues[0].message}`);
  return r.output;
}

/** Where two [west, south, east, north] boxes overlap. */
function overlap(a: SiteBBox, b: SiteBBox): SiteBBox {
  return [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
}

/** Smallest [west, south, east, north] box enclosing both boxes. */
function unionBox(a: SiteBBox, b: SiteBBox): SiteBBox {
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

function boxesIntersect(a: SiteBBox, b: SiteBBox): boolean {
  return a[2] >= b[0] && a[0] <= b[2] && a[3] >= b[1] && a[1] <= b[3];
}

const M_PER_DEG_LAT = 111_320;

/** Bounding box around `plot` widened by `marginM` metres on every side. */
function plotBBox(plot: readonly LngLat[], marginM: number): SiteBBox {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  const dLat = marginM / M_PER_DEG_LAT;
  for (const [lng, lat] of plot) {
    const dLng = dLat / Math.cos((lat * Math.PI) / 180);
    if (lng - dLng < w) w = lng - dLng;
    if (lng + dLng > e) e = lng + dLng;
    if (lat - dLat < s) s = lat - dLat;
    if (lat + dLat > n) n = lat + dLat;
  }
  return [w, s, e, n];
}

interface TileEntry {
  path: string;
  bbox: SiteBBox;
}

/** Refreshes LRU recency on read for a Map-backed cache. */
function lruGet<V>(cache: Map<string, V>, key: string): V | undefined {
  const value = cache.get(key);
  if (value === undefined) return undefined;
  cache.delete(key);
  cache.set(key, value);
  return value;
}

/** Inserts into a bounded Map-backed LRU cache; returns true if an older entry was evicted. */
function lruSet<V>(cache: Map<string, V>, key: string, value: V, limit: number): boolean {
  cache.delete(key);
  cache.set(key, value);
  if (cache.size <= limit) return false;
  const oldest = cache.keys().next().value;
  if (oldest !== undefined) cache.delete(oldest);
  return true;
}

function createTileLoader(
  tiles: readonly TileEntry[],
  roads: RoadCollection,
  {
    fetchFn,
    base,
    timeoutMs,
    maxCachedTiles = MAX_CACHED_TILES,
  }: { fetchFn: typeof fetch; base: string; timeoutMs: number; maxCachedTiles?: number },
): SiteTileLoader {
  const byPath = new Map(tiles.map((t) => [t.path, t]));
  const tilesUnion = tiles.map((t) => t.bbox).reduce(unionBox);
  const fullBBox = overlap(tilesUnion, roads.bbox);
  const tileCache = new Map<string, BuildingCollection>();
  const mergedCache = new Map<string, SiteData>();

  const keyForPlot = (plot: readonly LngLat[]): string | null => {
    if (plot.length === 0 || !covers(fullBBox, plot, SITE_MARGIN_M)) return null;
    const need = plotBBox(plot, SITE_MARGIN_M);
    const picked = tiles.filter((t) => boxesIntersect(t.bbox, need));
    if (picked.length === 0) return null;
    const pickedBBox = overlap(picked.map((t) => t.bbox).reduce(unionBox), roads.bbox);
    if (!covers(pickedBBox, plot, SITE_MARGIN_M)) return null;
    return picked
      .map((t) => t.path)
      .sort()
      .join(",");
  };

  const peekForKey = (key: string): SiteData | undefined => lruGet(mergedCache, key);

  const loadForKey = async (key: string, signal?: AbortSignal): Promise<SiteLoad> => {
    const existing = lruGet(mergedCache, key);
    if (existing) return { status: "ok", data: existing };
    const paths = [...new Set(key.split(",").filter(Boolean))];
    const entries = paths.map((p) => byPath.get(p)).filter((t): t is TileEntry => t !== undefined);
    if (entries.length !== paths.length || entries.length === 0) {
      return unavailable(
        "The site data does not reach 500 m around this plot.",
        "SITE_OUT_OF_EXTENT",
      );
    }
    const timeout = AbortSignal.timeout(timeoutMs);
    const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
    try {
      const resolved = await Promise.all(
        entries.map(async (t) => {
          const cached = lruGet(tileCache, t.path);
          if (cached) return cached;
          const fc = await fetchChecked(fetchFn, `${base}${t.path}`, BuildingsSchema, stop);
          // Cache each tile as soon as it validates so a sibling error/abort does not discard it.
          if (lruSet(tileCache, t.path, fc, maxCachedTiles)) mergedCache.clear();
          return fc;
        }),
      );
      const features = resolved.flatMap((fc) => fc.features);
      // Use the validated tile payloads' bboxes rather than trusting manifest metadata alone.
      const tileBBox = resolved.map((fc) => fc.bbox).reduce(unionBox);
      const data: SiteData = {
        buildings: { type: "FeatureCollection", bbox: tileBBox, features },
        roads,
        bbox: overlap(tileBBox, roads.bbox),
      };
      lruSet(mergedCache, key, data, MAX_CACHED_MERGED);
      return { status: "ok", data };
    } catch (error) {
      if (signal?.aborted) return unavailable("Cancelled.");
      console.error("[site tiles] failed to load", error);
      return unavailable(error instanceof Error ? error.message : String(error));
    }
  };

  return { fullBBox, keyForPlot, peekForKey, loadForKey };
}

export async function loadSiteData({
  fetchFn = (input, init) => fetch(input, init),
  base = `${import.meta.env.BASE_URL}data/`,
  signal,
  timeoutMs = SITE_TIMEOUT_MS,
  maxCachedTiles = MAX_CACHED_TILES,
}: {
  fetchFn?: typeof fetch;
  base?: string;
  /** Aborted by the caller when the result is no longer wanted (the stage unmounted). */
  signal?: AbortSignal;
  timeoutMs?: number;
  maxCachedTiles?: number;
} = {}): Promise<SiteLoad> {
  const root = normalizeBase(base);
  const timeout = AbortSignal.timeout(timeoutMs);
  const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const manifest = await fetchChecked(fetchFn, `${root}manifest.json`, ManifestSchema, stop);
    const listed = new Set<string>();
    const tileEntries: TileEntry[] = [];
    for (const f of manifest.files) {
      if (listed.has(f.path)) throw new Error(`manifest lists ${f.path} more than once`);
      listed.add(f.path);
      if (!BUILDING_TILE_RE.test(f.path)) continue;
      if (!f.bbox) throw new Error(`manifest tile ${f.path} is missing bbox`);
      tileEntries.push({ path: f.path, bbox: f.bbox });
    }
    for (const path of ["site-buildings.geojson", "site-roads.geojson"]) {
      if (!listed.has(path)) throw new Error(`manifest does not list ${path}`);
    }
    const [buildings, roads] = await Promise.all([
      fetchChecked(fetchFn, `${root}site-buildings.geojson`, BuildingsSchema, stop),
      fetchChecked(fetchFn, `${root}site-roads.geojson`, RoadsSchema, stop),
    ]);
    const tiles =
      tileEntries.length > 0
        ? createTileLoader(tileEntries, roads, { fetchFn, base: root, timeoutMs, maxCachedTiles })
        : undefined;
    return {
      status: "ok",
      data: {
        buildings,
        roads,
        bbox: overlap(buildings.bbox, roads.bbox),
        ...(tiles ? { tiles } : {}),
      },
    };
  } catch (error) {
    // The caller gave up: nobody will show this result, so there is nothing to report.
    if (signal?.aborted) return unavailable("Cancelled.");
    // Logged, never thrown: the stage shows the "could not load" chip instead.
    console.error("[site data] failed to load", error);
    return unavailable(error instanceof Error ? error.message : String(error));
  }
}

/** Every corner of the plot lies inside the data's extent, with `marginM` metres to spare. */
export function covers(bbox: readonly number[], plot: readonly LngLat[], marginM = 0): boolean {
  const [w = 0, s = 0, e = 0, n = 0] = bbox;
  const dLat = marginM / M_PER_DEG_LAT;
  return plot.every(([lng, lat]) => {
    const dLng = dLat / Math.cos((lat * Math.PI) / 180);
    return lng - dLng >= w && lng + dLng <= e && lat - dLat >= s && lat + dLat <= n;
  });
}

/** The loaded site data for this plot: unavailable when the data does not reach about 500 m
 * around it (a city cut off on one side would mislead). */
export function siteForPlot(load: SiteLoad, plot: readonly LngLat[]): SiteLoad {
  if (load.status !== "ok") return load;
  return covers(load.data.bbox, plot, SITE_MARGIN_M)
    ? load
    : unavailable("The site data does not reach 500 m around this plot.", "SITE_OUT_OF_EXTENT");
}

export type PlanLoad =
  | { status: "ok"; zones: ZoneCollection; stations: StationCollection }
  | { status: "unavailable"; reason: string };

/** The city-wide zone map and station buffers (Story 6). About 1 MB gzipped, so they load only
 * once a plot is drawn. A failure leaves the zone "unknown" (a พ.5 what-if) and the station
 * flag for the user to set. */
export async function loadPlanData({
  fetchFn = (input, init) => fetch(input, init),
  base = `${import.meta.env.BASE_URL}data/`,
  timeoutMs = SITE_TIMEOUT_MS,
}: { fetchFn?: typeof fetch; base?: string; timeoutMs?: number } = {}): Promise<PlanLoad> {
  const root = normalizeBase(base);
  const stop = AbortSignal.timeout(timeoutMs);
  try {
    const [zones, stations] = await Promise.all([
      fetchChecked(fetchFn, `${root}zones-2556.geojson`, ZonesSchema, stop),
      fetchChecked(fetchFn, `${root}stations-500m.geojson`, StationsSchema, stop),
    ]);
    return { status: "ok", zones, stations };
  } catch (error) {
    console.error("[plan data] zone map or station buffers failed to load", error);
    return {
      status: "unavailable",
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}

export type VacantLoad =
  { status: "ok"; lots: VacantLotCollection } | { status: "unavailable"; reason: string };

/** The OSM "possibly vacant" lots in พ.5 (PK-64), about 40 kB gzipped. Loaded once the map is up
 * (or on "Find an empty lot"); a failure only means no lots to show. */
export async function loadVacantLots({
  fetchFn = (input, init) => fetch(input, init),
  base = `${import.meta.env.BASE_URL}data/`,
  timeoutMs = SITE_TIMEOUT_MS,
}: { fetchFn?: typeof fetch; base?: string; timeoutMs?: number } = {}): Promise<VacantLoad> {
  const root = normalizeBase(base);
  try {
    const lots = await fetchChecked(
      fetchFn,
      `${root}vacant-lots.geojson`,
      VacantLotsSchema,
      AbortSignal.timeout(timeoutMs),
    );
    return { status: "ok", lots };
  } catch (error) {
    console.error("[vacant lots] failed to load", error);
    return {
      status: "unavailable",
      reason: error instanceof Error ? error.message : String(error),
    };
  }
}
