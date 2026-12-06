// Reads the site data for a drawn plot (Story 6, T066): on Confirm the zone, road edge, width
// prefill and station flag; after a corner drag only the zone and station (the user's edge and
// width are kept). The zone map loads on the first drawn plot. Answers are tagged with the plot
// they were computed for, so a late answer never lands on a newer plot.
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
import type { AppStore, SiteAnswers } from "../state/store.ts";
import type { SiteView } from "./useSite.ts";

/** Wait for the drag to settle before re-reading the zone. */
const DRAG_SETTLE_MS = 250;

export function usePlotAnswers(
  store: AppStore,
  site: SiteView,
  loadPlan: () => Promise<PlanLoad>,
): void {
  const drawn = useStore(store, (s) => s.presetId === null && s.draw.mode === "editing");
  const plot = useStore(store, (s) => s.scenario.plot);
  const reading = useStore(store, (s) => s.zone.status === "reading");
  const [plan, setPlan] = useState<PlanLoad | null>(null);
  const requested = useRef(false);
  /** The plot last answered: the zone settling must not re-read the same plot. */
  const answered = useRef<readonly unknown[] | null>(null);

  useEffect(() => {
    if (!drawn || requested.current) return;
    requested.current = true;
    void loadPlan()
      .catch((error: unknown): PlanLoad => ({ status: "unavailable", reason: String(error) }))
      .then(setPlan);
  }, [drawn, loadPlan]);

  // Roads come with the surrounding city; "unavailable" means no suggestion, not a wait.
  const roads: RoadCollection | null | undefined =
    site.status === "loading" ? undefined : site.status === "ok" ? site.layer.data.roads : null;

  useEffect(() => {
    if (!drawn || !plan || plot.length < 3) return;
    if (reading && roads === undefined) return;
    if (!reading && answered.current === plot) return;
    const timer = window.setTimeout(
      () => {
        try {
          answered.current = plot;
          const answers: SiteAnswers = { plot };
          if (plan.status === "ok") {
            const zone = detectZone(plan.zones, plot);
            answers.zone = zone ? { status: "known", code: zone.code } : { status: "outside" };
            answers.nearStation = stationCoversPlot(plan.stations, plot);
          } else {
            answers.zone = { status: "unavailable" };
          }
          if (reading) {
            const road = roads ? suggestRoad(roads, plot) : { edge: -1, road: null };
            answers.frontageEdge = road.edge;
            answers.roadName = road.road?.name ?? road.road?.nameTh ?? null;
            answers.prefill = prefillRoadWidth(road.road);
          }
          store.getState().applySiteAnswers(answers);
        } catch (error) {
          // Odd geometry must not take the rail down: the user can still set everything by hand.
          console.error(error);
          store.getState().applySiteAnswers({ plot, zone: { status: "unavailable" } });
        }
      },
      reading ? 0 : DRAG_SETTLE_MS,
    );
    return () => {
      window.clearTimeout(timer);
    };
  }, [store, drawn, plan, plot, reading, roads]);
}
