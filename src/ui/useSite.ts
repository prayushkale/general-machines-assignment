// The surrounding city for the shown plot (Story 5, Story 13 / PK-50): loads the initial snapshot
// once after the first render (results first, SC-007). If the snapshot was split into tiles to
// stay within the 2.5 MB gzipped initial budget, tiles for plots outside the preset area load
// lazily only when such a plot is shown. Nothing here may take the app down: any failure becomes
// "unavailable" (Story 5 AC4).
import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import {
  SITE_MARGIN_M,
  covers,
  siteForPlot,
  type SiteData,
  type SiteLoad,
  type SiteUnavailableCode,
} from "../data/loaders.ts";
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

  // Use the last valid plot when available, else a freshly drawn/adopted plot (>= 3 corners) so
  // neighbours load immediately even before the road width is confirmed.
  const plot = useStore(
    store,
    (s) => s.lastValidInput?.plot ?? (s.scenario.plot.length >= 3 ? s.scenario.plot : undefined),
  );

  // PK-50 AC2: only load tiles when a plot lies outside the initial preset area (with 500 m margin).
  const tileKey =
    load?.status === "ok" && plot && !covers(load.data.bbox, plot, SITE_MARGIN_M)
      ? (load.data.tiles?.keyForPlot(plot) ?? null)
      : null;

  const [tileLoad, setTileLoad] = useState<{
    base: SiteData;
    key: string;
    result: SiteLoad;
  } | null>(null);

  useEffect(() => {
    if (load?.status !== "ok" || tileKey === null) return;
    const base = load.data;
    const tiles = base.tiles;
    if (!tiles) return;
    const ctl = new AbortController();
    void tiles
      .loadForKey(tileKey, ctl.signal)
      .catch((error: unknown): SiteLoad => {
        console.error(error);
        return { ...FAILED, reason: String(error) };
      })
      .then((result) => {
        if (!ctl.signal.aborted) setTileLoad({ base, key: tileKey, result });
      });
    return () => {
      ctl.abort();
    };
  }, [load, tileKey]);

  return useMemo((): SiteView => {
    if (!load) return { status: "loading" };
    try {
      let active: SiteLoad = load;
      if (tileKey !== null && load.status === "ok") {
        if (tileLoad?.base !== load.data || tileLoad.key !== tileKey) return { status: "loading" };
        active = tileLoad.result;
      }
      const site = plot ? siteForPlot(active, plot) : active;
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
  }, [load, plot, tileKey, tileLoad]);
}
