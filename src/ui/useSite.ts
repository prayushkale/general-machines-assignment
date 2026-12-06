// The surrounding city for the shown plot (Story 5): loads the snapshot once after the first
// render (results first, SC-007), then works out which buildings stand on the plot and the
// measured-vs-estimated counts. Recomputed only when the shown plot changes. Nothing here may
// take the app down: any failure becomes "unavailable" (Story 5 AC4).
import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import { siteForPlot, type SiteLoad, type SiteUnavailableCode } from "../data/loaders.ts";
import { buildingsInPlot, heightCounts, type HeightCounts } from "../data/site.ts";
import type { SiteLayerData } from "../map/siteLayers.ts";
import type { AppStore } from "../state/store.ts";

export type SiteView =
  | { status: "loading" }
  | { status: "unavailable"; code: SiteUnavailableCode }
  | { status: "ok"; layer: SiteLayerData; counts: HeightCounts };

const FAILED = { status: "unavailable", code: "SITE_DATA_UNAVAILABLE" } as const;

export function useSite(
  store: AppStore,
  loadSite: (signal: AbortSignal) => Promise<SiteLoad>,
): SiteView {
  const [load, setLoad] = useState<SiteLoad | null>(null);
  useEffect(() => {
    // Aborting cancels the download when the app goes away (and the StrictMode re-run).
    const ctl = new AbortController();
    void loadSite(ctl.signal)
      .catch((error: unknown): SiteLoad => {
        console.error(error);
        return { ...FAILED, reason: String(error) };
      })
      .then((r) => {
        if (!ctl.signal.aborted) setLoad(r);
      });
    return () => {
      ctl.abort();
    };
  }, [loadSite]);

  const plot = useStore(store, (s) => s.lastValidInput?.plot);
  return useMemo((): SiteView => {
    if (!load) return { status: "loading" };
    try {
      const site = plot ? siteForPlot(load, plot) : load;
      if (site.status !== "ok") return { status: "unavailable", code: site.code };
      const hidden = plot ? buildingsInPlot(site.data.buildings, plot) : new Set<number>();
      return {
        status: "ok",
        layer: { data: site.data, hidden },
        counts: heightCounts(site.data.buildings, hidden),
      };
    } catch (error) {
      // A bug or odd geometry in the city must not unmount the results (this runs outside the
      // panels' error boundaries).
      console.error(error);
      return FAILED;
    }
  }, [load, plot]);
}
