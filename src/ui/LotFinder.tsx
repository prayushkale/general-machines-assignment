// PK-64 (spec 002 §S10): "Find an empty lot". The button (Plot card and the empty stage card)
// opens a card on the stage showing one OSM "possibly vacant" lot at a time, nearest first from
// the map centre, with Previous / Next and "Use this lot as my plot". Every lot carries the
// label "Possibly vacant (OpenStreetMap), not checked on site" (AC4).
import { useEffect, useRef } from "react";
import { useStore } from "zustand";
import { LOT_LABEL, lotCorners, lotKindLabel, lotProblem } from "../data/vacantLots.ts";
import { plotArea } from "../domain/index.ts";
import { START_CENTER, type AppStore } from "../state/store.ts";
import { fmtNumber } from "./format.ts";
import styles from "./LotFinder.module.css";
import { selectedLot, type LotFinder } from "./lotFinder.ts";

export function FindLotButton({
  store,
  finder,
  className,
}: {
  store: AppStore;
  finder: LotFinder;
  className?: string | undefined;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        // The map centre when the camera last settled; the start view before that.
        void finder.getState().find(store.getState().camera?.center ?? START_CENTER);
      }}
    >
      Find an empty lot
    </button>
  );
}

export function LotFinderCard({ store, finder }: { store: AppStore; finder: LotFinder }) {
  const open = useStore(finder, (s) => s.open);
  const load = useStore(finder, (s) => s.load);
  const count = useStore(finder, (s) => s.order.length);
  const index = useStore(finder, (s) => s.index);
  // Re-read whenever the position or the data changes.
  const lot = useStore(finder, selectedLot);
  const { next, previous, close } = finder.getState();
  const card = useRef<HTMLElement>(null);

  // Below 768 px the stage sits above the rail: opened from the rail's button, the card would be
  // off screen. Scroll the page (only the page: scrollIntoView would also scroll the stage's own
  // overflow-hidden box and shift the map) so the stage, with the lot and the card, is in view.
  useEffect(() => {
    const el = card.current;
    if (!open || !el) return;
    const box = el.getBoundingClientRect();
    if (box.top >= 0 && box.bottom <= window.innerHeight) return;
    const stageTop = (el.offsetParent ?? el).getBoundingClientRect().top;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: stageTop, behavior: reduced ? "auto" : "smooth" });
  }, [open]);

  // Escape closes the card, unless something above it (a drawer) handles the key first.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) close();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  if (!open) return null;

  const closeButton = (
    <button type="button" className={styles["close"]} aria-label="Close empty lots" onClick={close}>
      ×
    </button>
  );

  let body: React.ReactNode;
  if (load === "unavailable") {
    body = <p className={styles["message"]}>Empty lots could not load.</p>;
  } else if (load !== "ok") {
    body = (
      <p className={styles["message"]} role="status">
        Finding empty lots…
      </p>
    );
  } else if (count === 0 || !lot) {
    body = (
      <p className={styles["message"]}>
        No possibly vacant lots are mapped in OpenStreetMap for this zone.
      </p>
    );
  } else {
    const corners = lotCorners(lot);
    const problem = lotProblem(lot);
    const kind = lotKindLabel(lot.properties.kind);
    const name = lot.properties.name;
    const area = corners ? plotArea(corners).m2 : null;
    body = (
      <>
        <p className={styles["position"]} aria-live="polite">
          Lot {index + 1} of {count}, nearest first
        </p>
        <h3 className={styles["title"]}>{name ?? kind}</h3>
        <p className={styles["meta"]}>
          {name ? `${kind} · ` : ""}
          {area !== null ? `about ${fmtNumber(Math.round(area))} m² · ` : ""}
          <a
            href={`https://www.openstreetmap.org/${lot.properties.osm}`}
            target="_blank"
            rel="noreferrer"
          >
            See it on OpenStreetMap ↗
          </a>
        </p>
        <p className={styles["label"]}>{LOT_LABEL}</p>
        {problem && <p className={styles["problem"]}>{problem}</p>}
        <div className={styles["actions"]}>
          <button
            type="button"
            className={styles["step"]}
            aria-label="Previous lot"
            onClick={previous}
            disabled={count < 2}
          >
            ‹ Previous
          </button>
          <button
            type="button"
            className={styles["step"]}
            aria-label="Next lot"
            onClick={next}
            disabled={count < 2}
          >
            Next ›
          </button>
          <button
            type="button"
            className={styles["use"]}
            disabled={!corners}
            onClick={() => {
              if (!corners) return;
              store.getState().adoptPlot(corners);
              close();
            }}
          >
            Use this lot as my plot
          </button>
        </div>
      </>
    );
  }

  return (
    <section ref={card} className={styles["card"]} role="region" aria-label="Empty lots">
      <div className={styles["head"]}>
        <h2 className={styles["heading"]}>Empty lots</h2>
        {closeButton}
      </div>
      {body}
    </section>
  );
}
