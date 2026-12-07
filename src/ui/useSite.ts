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
import type { RoadCollection } from "../data/schemas.ts";
import { buildingsInPlot, heightCounts, type HeightCounts } from "../data/site.ts";
import type { SiteLayerData } from "../map/siteLayers.ts";
import type { AppStore } from "../state/store.ts";

export type SiteView =
  | { status: "loading"; roads?: RoadCollection }
  | { status: "unavailable"; code: SiteUnavailableCode; roads?: RoadCollection }
  | { status: "ok"; layer: SiteLayerData; counts: HeightCounts; roads?: RoadCollection };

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

  // Prefer the active plot (>= 3 corners) when drawn/adopted so neighbours and tiles follow the
  // plot on screen even before road width is confirmed; fall back to lastValidInput when drawing.
  const plot = useStore(store, (s) =>
    s.scenario.plot.length >= 3 ? s.scenario.plot : s.lastValidInput?.plot,
  );

  // PK-50 AC2: determine inside a crash-containment boundary whether lazy building tiles are needed.
  const tileLookup = useMemo((): {
    key: string | null;
    cached: SiteData | null;
    failed: boolean;
  } => {
    if (load?.status !== "ok" || !plot) return { key: null, cached: null, failed: false };
    try {
      if (covers(load.data.bbox, plot, SITE_MARGIN_M)) {
        return { key: null, cached: null, failed: false };
      }
      const tiles = load.data.tiles;
      if (!tiles) return { key: null, cached: null, failed: false };
      const key = tiles.keyForPlot(plot);
      if (key === null) return { key: null, cached: null, failed: false };
      const cached = tiles.peekForKey(key) ?? null;
      return { key, cached, failed: false };
    } catch (error) {
      console.error(error);
      return { key: null, cached: null, failed: true };
    }
  }, [load, plot]);

  const { key: tileKey, cached: cachedTileData } = tileLookup;

  const [tileLoad, setTileLoad] = useState<{
    base: SiteData;
    key: string;
    result: SiteLoad;
  } | null>(null);

  useEffect(() => {
    if (load?.status !== "ok" || tileKey === null || cachedTileData !== null) return;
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
      // Clear stale tile results (especially prior failures) when leaving this tile key so a
      // later return starts cleanly in "loading" and retries instead of flashing a stale error.
      setTileLoad(null);
    };
  }, [load, tileKey, cachedTileData]);

  return useMemo((): SiteView => {
    if (!load) return { status: "loading" };
    const roads = load.status === "ok" ? load.data.roads : undefined;
    if (tileLookup.failed) return roads ? { ...FAILED, roads } : FAILED;
    try {
      let active: SiteLoad = load;
      if (tileKey !== null && load.status === "ok") {
        if (cachedTileData !== null) {
          active = { status: "ok", data: cachedTileData };
        } else if (tileLoad?.base === load.data && tileLoad.key === tileKey) {
          active = tileLoad.result;
        } else {
          return roads ? { status: "loading", roads } : { status: "loading" };
        }
      }
      const site = plot ? siteForPlot(active, plot) : active;
      if (site.status !== "ok") {
        return roads
          ? { status: "unavailable", code: site.code, roads }
          : { status: "unavailable", code: site.code };
      }
      const hidden = plot ? buildingsInPlot(site.data.buildings, plot) : new Set<number>();
      return {
        status: "ok",
        layer: { data: site.data, hidden },
        counts: heightCounts(site.data.buildings, hidden),
        roads: site.data.roads,
      };
    } catch (error) {
      // A bug or odd geometry in the city must not unmount the results (this runs outside the
      // panels' error boundaries).
      console.error(error);
      return roads ? { ...FAILED, roads } : FAILED;
    }
  }, [load, plot, tileLookup.failed, tileKey, cachedTileData, tileLoad]);
}
