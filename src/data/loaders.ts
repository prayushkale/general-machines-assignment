// Site-data loaders (T059, contracts/site-data.md). The shell loads the committed snapshot after
// the first result. Any failure (missing file, bad JSON, schema failure, offline) gives
// SITE_DATA_UNAVAILABLE: the plot, envelope and designs carry on on plain ground.
import * as v from "valibot";
import type { LngLat } from "../domain/index.ts";
import {
  BuildingsSchema,
  ManifestSchema,
  RoadsSchema,
  type BuildingCollection,
  type RoadCollection,
  type SiteBBox,
} from "./schemas.ts";

export interface SiteData {
  buildings: BuildingCollection;
  roads: RoadCollection;
  /** The extent both files cover; a plot outside it gets no city. */
  bbox: SiteBBox;
}

export type SiteLoad =
  | { status: "ok"; data: SiteData }
  | { status: "unavailable"; code: "SITE_DATA_UNAVAILABLE"; reason: string };

const unavailable = (reason: string): SiteLoad => ({
  status: "unavailable",
  code: "SITE_DATA_UNAVAILABLE",
  reason,
});

async function fetchChecked<S extends v.GenericSchema>(
  fetchFn: typeof fetch,
  url: string,
  schema: S,
): Promise<v.InferOutput<S>> {
  const res = await fetchFn(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${String(res.status)}`);
  const r = v.safeParse(schema, await res.json());
  if (!r.success) throw new Error(`${url}: ${r.issues[0].message}`);
  return r.output;
}

export async function loadSiteData(
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
  base = `${import.meta.env.BASE_URL}data/`,
): Promise<SiteLoad> {
  try {
    const manifest = await fetchChecked(fetchFn, `${base}manifest.json`, ManifestSchema);
    const listed = new Set(manifest.files.map((f) => f.path));
    for (const path of ["site-buildings.geojson", "site-roads.geojson"]) {
      if (!listed.has(path)) throw new Error(`manifest does not list ${path}`);
    }
    const [buildings, roads] = await Promise.all([
      fetchChecked(fetchFn, `${base}site-buildings.geojson`, BuildingsSchema),
      fetchChecked(fetchFn, `${base}site-roads.geojson`, RoadsSchema),
    ]);
    return { status: "ok", data: { buildings, roads, bbox: buildings.bbox } };
  } catch (error) {
    // Logged, never thrown: the stage shows the "could not load" chip instead.
    console.error(error);
    return unavailable(error instanceof Error ? error.message : String(error));
  }
}

/** Every corner of the plot lies inside the data's extent. */
export function covers(bbox: readonly number[], plot: readonly LngLat[]): boolean {
  const [w = 0, s = 0, e = 0, n = 0] = bbox;
  return plot.every(([lng, lat]) => lng >= w && lng <= e && lat >= s && lat <= n);
}

/** The loaded site data for this plot: unavailable when the plot is outside its extent. */
export function siteForPlot(load: SiteLoad, plot: readonly LngLat[]): SiteLoad {
  if (load.status !== "ok") return load;
  return covers(load.data.bbox, plot) ? load : unavailable("The plot is outside the site data.");
}
