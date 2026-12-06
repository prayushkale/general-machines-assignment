// Site-data status (T061, DESIGN §8 Stage row, §6 footer): the stage chip while the city loads
// or when it could not load, and the footer counter of measured versus estimated heights.
import type { HeightCounts } from "../data/site.ts";
import { fmtNumber } from "./format.ts";
import styles from "./Stage.module.css";

export const LOADING = "Loading surrounding city…";
export const CITY_FAILED = "The surrounding city could not load; plot and results still work.";

type CitySite = { status: "loading" | "unavailable" } | { status: "ok"; counts: HeightCounts };

/** Top-left stage chip: loading until both the basemap and the city data have settled. */
export function SiteChip({
  site,
  basemapLoading,
}: {
  site: { status: CitySite["status"] };
  basemapLoading: boolean;
}) {
  if (site.status === "unavailable") {
    return (
      <p className={styles["chip"]} data-position="top-left">
        {CITY_FAILED}
      </p>
    );
  }
  if (site.status === "loading" || basemapLoading) {
    return (
      <p className={styles["chip"]} data-position="top-left" role="status">
        {LOADING}
      </p>
    );
  }
  return null;
}

/** Footer counter (FR-041): how many neighbour heights are measured versus estimated. */
export function SiteCounter({ site }: { site: CitySite }) {
  if (site.status !== "ok") return null;
  const { measured, estimated } = site.counts;
  return (
    <p>{`Neighbour heights: ${fmtNumber(measured)} from map data, ${fmtNumber(estimated)} estimated (3 storeys × 3.5 m).`}</p>
  );
}
