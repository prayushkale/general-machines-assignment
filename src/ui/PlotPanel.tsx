// PK-100 AC2 (spec 004 §S1): the Plot card, floating at the top-left of the stage. Once there is a
// plot it folds to a one-line summary pill ("6,400 m² · พ.5 · 30 m road · Edit") so the 3D view
// stays clear, and expands on click. It shares the top-left slot with the Empty lots card: App
// unmounts it while that card is open (the pill cannot be pressed then).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import type { Place } from "../data/photon.ts";
import { resolvedZoneOf, type AppStore } from "../state/store.ts";
import type { Describe } from "./describeApi.ts";
import { fmtNumber } from "./format.ts";
import type { LotFinder } from "./lotFinder.ts";
import { PlotCard } from "./PlotCard.tsx";
import type { StationRead } from "./stationProvenance.ts";
import styles from "./PlotPanel.module.css";

/** The pill's one line: area · zone · road. Missing parts drop out; a missing road width is said. */
export function plotSummary(
  areaM2: number | null,
  zone: string | null,
  roadWidthM: number | null,
): string {
  const parts = [
    areaM2 === null ? "Plot" : `${fmtNumber(Math.round(areaM2))} m²`,
    ...(zone ? [zone] : []),
    roadWidthM === null ? "road width needed" : `${String(roadWidthM)} m road`,
  ];
  return parts.join(" · ");
}

function Chevron({ up }: { up: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path
        d={up ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
      />
    </svg>
  );
}

export function PlotPanel({
  store,
  search,
  finder,
  describe,
  intro,
  station,
}: {
  store: AppStore;
  search: (query: string, signal: AbortSignal) => Promise<Place[]>;
  finder?: LotFinder | undefined;
  describe?: Describe | undefined;
  /** The first-use steps, shown at the top of the expanded card. */
  intro?: ReactNode;
  /** How the station check went for this plot (usePlotAnswers). */
  station?: StationRead | undefined;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const drawing = useStore(store, (s) => s.draw.mode === "drawing");
  const areaM2 = useStore(store, (s) => s.lastValid?.plot.areaM2 ?? null);
  const zone = useStore(store, (s) => {
    // While a drawn plot's zone is read there is no zone to name yet.
    if (s.zone.status === "reading" && s.scenario.zoneOverride === null && s.presetId === null)
      return null;
    const resolved = resolvedZoneOf(s.zone, s.scenario.zoneOverride);
    // Not the plot's own rules (zone unknown, or the user's what-if): say so, as the card does.
    return resolved.whatIf ? `${resolved.code} what-if` : resolved.code;
  });
  const road = useStore(store, (s) => s.scenario.roadWidthM);
  const pill = useRef<HTMLButtonElement>(null);
  const collapse = useRef<HTMLButtonElement>(null);

  // A toggle removes the button that was pressed: hand focus to its counterpart (only after a
  // toggle, never on mount).
  const toggled = useRef(false);
  useEffect(() => {
    if (!toggled.current) return;
    toggled.current = false;
    (collapsed ? pill.current : collapse.current)?.focus({ preventScroll: true });
  }, [collapsed]);

  const toggle = (next: boolean) => {
    toggled.current = true;
    setCollapsed(next);
  };

  // Drawing always shows the toolbar: there is nothing to fold away while corners are placed.
  const folded = collapsed && !drawing;
  const summary = plotSummary(areaM2, zone, road);

  return (
    <div className={styles["panel"]} data-collapsed={folded} data-drawing={drawing}>
      {folded ? (
        <button
          ref={pill}
          type="button"
          className={styles["pill"]}
          aria-expanded="false"
          // The visible words in order ("… 30 m road", "Edit"), then what Edit opens.
          aria-label={`${summary} · Edit plot`}
          onClick={() => {
            toggle(false);
          }}
        >
          <span className={styles["summary"]}>{summary}</span>
          <span className={styles["edit"]} aria-hidden="true">
            Edit
            <Chevron up={false} />
          </span>
        </button>
      ) : (
        <PlotCard
          store={store}
          search={search}
          finder={finder}
          describe={describe}
          intro={intro}
          station={station}
          headerAction={
            <button
              ref={collapse}
              type="button"
              className={styles["collapse"]}
              aria-expanded="true"
              aria-label="Collapse plot settings"
              title="Fold the plot settings into one line"
              onClick={() => {
                toggle(true);
              }}
            >
              <Chevron up />
            </button>
          }
        />
      )}
    </div>
  );
}
