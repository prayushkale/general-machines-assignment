// Site-data loaders (T059, contracts/site-data.md). The shell loads the committed snapshot after
// the first result. Any failure (missing file, bad JSON, schema failure, offline, too slow) gives
// SITE_DATA_UNAVAILABLE, and a plot the data does not reach gives SITE_OUT_OF_EXTENT: either way
// the plot, envelope and designs carry on on plain ground.
import * as v from "valibot";
import type { LngLat } from "../domain/index.ts";
import {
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

export interface SiteData {
  buildings: BuildingCollection;
  roads: RoadCollection;
  /** The extent both files cover (the overlap of their bboxes); a plot outside it gets no city. */
  bbox: SiteBBox;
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

export async function loadSiteData({
  fetchFn = (input, init) => fetch(input, init),
  base = `${import.meta.env.BASE_URL}data/`,
  signal,
  timeoutMs = SITE_TIMEOUT_MS,
}: {
  fetchFn?: typeof fetch;
  base?: string;
  /** Aborted by the caller when the result is no longer wanted (the stage unmounted). */
  signal?: AbortSignal;
  timeoutMs?: number;
} = {}): Promise<SiteLoad> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const stop = signal ? AbortSignal.any([signal, timeout]) : timeout;
  try {
    const manifest = await fetchChecked(fetchFn, `${base}manifest.json`, ManifestSchema, stop);
    const listed = new Set(manifest.files.map((f) => f.path));
    for (const path of ["site-buildings.geojson", "site-roads.geojson"]) {
      if (!listed.has(path)) throw new Error(`manifest does not list ${path}`);
    }
    const [buildings, roads] = await Promise.all([
      fetchChecked(fetchFn, `${base}site-buildings.geojson`, BuildingsSchema, stop),
      fetchChecked(fetchFn, `${base}site-roads.geojson`, RoadsSchema, stop),
    ]);
    return { status: "ok", data: { buildings, roads, bbox: overlap(buildings.bbox, roads.bbox) } };
  } catch (error) {
    // The caller gave up: nobody will show this result, so there is nothing to report.
    if (signal?.aborted) return unavailable("Cancelled.");
    // Logged, never thrown: the stage shows the "could not load" chip instead.
    console.error(error);
    return unavailable(error instanceof Error ? error.message : String(error));
  }
}

const M_PER_DEG_LAT = 111_320;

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
  const stop = AbortSignal.timeout(timeoutMs);
  try {
    const [zones, stations] = await Promise.all([
      fetchChecked(fetchFn, `${base}zones-2556.geojson`, ZonesSchema, stop),
      fetchChecked(fetchFn, `${base}stations-500m.geojson`, StationsSchema, stop),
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
  try {
    const lots = await fetchChecked(
      fetchFn,
      `${base}vacant-lots.geojson`,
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
