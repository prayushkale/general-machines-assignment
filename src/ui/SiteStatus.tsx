// Site-data status (T061, DESIGN §8 Stage row, §6 footer): the stage chip while the city loads
// or when it could not load, and the footer counter of measured versus estimated heights.
import type { SiteUnavailableCode } from "../data/loaders.ts";
import type { HeightCounts } from "../data/site.ts";
import footer from "./Disclaimer.module.css";
import { fmtNumber } from "./format.ts";
import styles from "./Stage.module.css";
import { Ring } from "./craft/primitives.tsx";

export const LOADING = "Loading surrounding city…";
export const CITY_FAILED = "The surrounding city could not load; plot and results still work.";
export const CITY_OUT_OF_RANGE =
  "The surrounding city data does not reach this plot; plot and results still work.";

type CitySite =
  | { status: "loading" }
  | { status: "unavailable"; code?: SiteUnavailableCode }
  | { status: "ok"; counts: HeightCounts };

/**
 * Top-left stage chip: loading until both the basemap and the city data have settled. Every
 * message is the same `<p role="status">`, so React keeps one live region and a screen reader
 * announces "could not load" after "Loading…".
 */
export function SiteChip({
  site,
  basemapLoading,
}: {
  site: { status: CitySite["status"]; code?: SiteUnavailableCode };
  basemapLoading: boolean;
}) {
  const text =
    site.status === "unavailable"
      ? site.code === "SITE_OUT_OF_EXTENT"
        ? CITY_OUT_OF_RANGE
        : CITY_FAILED
      : site.status === "loading" || basemapLoading
        ? LOADING
        : null;
  if (text === null) return null;
  return (
    <p className={styles["chip"]} data-position="top-left" role="status">
      {text === LOADING && <Ring />}
      {text}
    </p>
  );
}

/** Footer counter (FR-041): how many neighbour heights are measured versus estimated. The line is
 * always there, so the footer does not grow (and the 3D view shrink) when the city arrives. */
export function SiteCounter({ site }: { site: CitySite }) {
  const text =
    site.status === "ok"
      ? `Neighbour heights: ${fmtNumber(site.counts.measured)} from map data, ${fmtNumber(site.counts.estimated)} estimated (3 storeys × 3.5 m).`
      : site.status === "loading"
        ? "Neighbour heights: loading…"
        : "";
  return (
    <p className={footer["counter"]} aria-hidden={text === "" ? true : undefined}>
      {text}
    </p>
  );
}
