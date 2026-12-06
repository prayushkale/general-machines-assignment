// The surrounding city for the shown plot (Story 5): loads the snapshot once after the first
// render (results first, SC-007), then works out which buildings stand on the plot and the
// measured-vs-estimated counts. Recomputed only when the shown plot changes.
import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import { siteForPlot, type SiteLoad } from "../data/loaders.ts";
import { buildingsInPlot, heightCounts, type HeightCounts } from "../data/site.ts";
import type { SiteLayerData } from "../map/siteLayers.ts";
import type { AppStore } from "../state/store.ts";

export type SiteView =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ok"; layer: SiteLayerData; counts: HeightCounts };

export function useSite(store: AppStore, loadSite: () => Promise<SiteLoad>): SiteView {
  const [load, setLoad] = useState<SiteLoad | null>(null);
  useEffect(() => {
    let live = true;
    void loadSite().then((r) => {
      if (live) setLoad(r);
    });
    return () => {
      live = false;
    };
  }, [loadSite]);

  const plot = useStore(store, (s) => s.lastValidInput?.plot);
  return useMemo((): SiteView => {
    if (!load) return { status: "loading" };
    const site = plot ? siteForPlot(load, plot) : load;
    if (site.status !== "ok") return { status: "unavailable" };
    const hidden = plot ? buildingsInPlot(site.data.buildings, plot) : new Set<number>();
    return {
      status: "ok",
      layer: { data: site.data, hidden },
      counts: heightCounts(site.data.buildings, hidden),
    };
  }, [load, plot]);
}
