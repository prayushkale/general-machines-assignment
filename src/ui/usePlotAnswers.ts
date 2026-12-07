// Reads the site data for a drawn plot (Story 6, T066): on Confirm the zone, road edge, width
// prefill and station flag; after a corner drag only the zone and station (the user's edge and
// width are kept). The zone map loads on the first drawn plot, and again on the next one if it
// failed. Answers are tagged with the plot they were computed for, so a late answer never lands on
// a newer plot. Each query fails on its own: a bad road read never discards a good zone.
import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { PlanLoad } from "../data/loaders.ts";
import type { RoadCollection } from "../data/schemas.ts";
import {
  detectZone,
  prefillRoadWidth,
  stationCoversPlot,
  suggestRoad,
} from "../data/siteQueries.ts";
import type { AppStore, SiteAnswers, ZoneDetection } from "../state/store.ts";
import type { StationRead } from "./stationProvenance.ts";
import type { SiteView } from "./useSite.ts";

/** Wait for the drag to settle before re-reading the zone. */
const DRAG_SETTLE_MS = 250;
const LOG = "[plot answers]";

/** Runs one site query; a throw (odd geometry) is logged and becomes `fallback`. */
function attempt<T>(what: string, query: () => T, fallback: T): T {
  try {
    return query();
  } catch (error) {
    console.error(`${LOG} ${what} failed`, error);
    return fallback;
  }
}

/** Returns how the station check went for the current plot (null: not run for it yet). */
export function usePlotAnswers(
  store: AppStore,
  site: SiteView,
  loadPlan: () => Promise<PlanLoad>,
): StationRead {
  const drawn = useStore(store, (s) => s.presetId === null && s.draw.mode === "editing");
  const plot = useStore(store, (s) => s.scenario.plot);
  const reading = useStore(store, (s) => s.zone.status === "reading");
  const [plan, setPlan] = useState<PlanLoad | null>(null);
  /** Mirrors `plan`, plus "loading": read by the load effect without re-running it. */
  const planState = useRef<PlanLoad | "loading" | null>(null);
  /** The plot last answered: the zone settling must not re-read the same plot. */
  const answered = useRef<readonly unknown[] | null>(null);
  /** The station check's result, tagged with the plot it was run for (PK-100 AC4). */
  const [station, setStation] = useState<{ plot: readonly unknown[]; read: StationRead } | null>(
    null,
  );

  // Runs when a plot is newly confirmed (the zone turns "reading"): the first load, or a retry
  // after a failure. Not on every render, so a failure is not retried in a loop. A drawn plot
  // restored from the session (PK-58) keeps its saved zone and answers (even if this load fails), but loads the map once so a later
  // corner drag is re-read like any other.
  useEffect(() => {
    const current = planState.current;
    if (!drawn || (!reading && current !== null)) return;
    // A restored plot already has its answers: re-read only after a corner moves (Stage 9).
    if (!reading) answered.current = store.getState().scenario.plot;
    if (current === "loading" || current?.status === "ok") return;
    planState.current = "loading";
    setPlan(null);
    void loadPlan()
      .catch((error: unknown): PlanLoad => ({ status: "unavailable", reason: String(error) }))
      .then((loaded) => {
        planState.current = loaded;
        setPlan(loaded);
      });
  }, [store, drawn, reading, loadPlan]);

  // Roads come with the initial snapshot (full พ.5 extent), so zone/road prefill never waits on
  // lazy building tiles or fails when a building tile does; "unavailable" means no suggestion.
  const roads: RoadCollection | null | undefined =
    site.roads ??
    (site.status === "loading" ? undefined : site.status === "ok" ? site.layer.data.roads : null);

  useEffect(() => {
    if (!drawn || !plan || plot.length < 3) return;
    if (reading && roads === undefined) return;
    if (!reading && answered.current === plot) return;
    const timer = window.setTimeout(
      () => {
        answered.current = plot;
        const answers: SiteAnswers = { plot };
        if (plan.status === "ok") {
          // Odd geometry must not take the rail down: the user can still set everything by hand.
          answers.zone = attempt<ZoneDetection>(
            "zone",
            () => {
              const zone = detectZone(plan.zones, plot);
              return zone ? { status: "known", code: zone.code } : { status: "outside" };
            },
            { status: "unavailable" },
          );
          const near = attempt("station", () => stationCoversPlot(plan.stations, plot), null);
          if (near !== null) answers.nearStation = near;
          setStation({ plot, read: near === null ? "failed" : "known" });
        } else {
          answers.zone = { status: "unavailable" };
        }
        if (reading) {
          const road = roads
            ? attempt("road", () => suggestRoad(roads, plot), null)
            : { edge: -1, road: null };
          answers.frontageEdge = road?.edge ?? -1;
          answers.roadName = road?.road?.name ?? road?.road?.nameTh ?? null;
          answers.prefill = road?.road
            ? prefillRoadWidth(road.road)
            : prefillRoadWidth(
                null,
                road === null ? "failed" : roads ? "none-near" : "no-site-data",
              );
        }
        store.getState().applySiteAnswers(answers);
      },
      reading ? 0 : DRAG_SETTLE_MS,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [store, drawn, plan, plot, reading, roads]);

  return station !== null && station.plot === plot ? station.read : null;
}
