// Narration UI (spec 002 § S14, DESIGN.md §7 #23): the caption strip, bottom-centre of the stage,
// and the mute button in the top bar. Captions reveal phrase by phrase as they are spoken (blur
// in); the whole line is in the live region at once, so a screen reader reads it once.
import type { CSSProperties, RefObject } from "react";
import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { Narrator } from "../audio/narrator.ts";
import styles from "./Narration.module.css";

function useNarrator(narrator: Narrator) {
  return useSyncExternalStore(narrator.subscribe, narrator.get);
}

/** How far the design dock (over the 3D view on desktop, under it as a list below 768 px) or the
 * map credit reaches up from the bottom of the stage: the captions sit just above it. */
function useDockClearance(
  stage: RefObject<HTMLElement | null> | undefined,
  captionId: number | undefined,
): number {
  const [clearance, setClearance] = useState(0);
  useLayoutEffect(() => {
    const el = stage?.current;
    // Only while a caption shows: a state update in the first commit's layout effects would
    // flush every passive effect early, starting the map chunk before the rail paints (SC-007).
    if (!el || captionId === undefined) return;
    // PK-73: also MapLibre's map credit, which sits at the bottom of the map on phones (and
    // just above the dock on desktop): the strip clears whichever reaches higher.
    const below = () =>
      [el.querySelector("[data-dock]"), el.querySelector(".maplibregl-ctrl-attrib")].filter(
        (n): n is Element => n !== null,
      );
    const measure = () => {
      const bottom = el.getBoundingClientRect().bottom;
      // A hidden credit (MapLibre's maplibregl-attrib-empty, before the style loads) measures 0.
      const tops = below()
        .map((n) => n.getBoundingClientRect())
        .filter((r) => r.height > 0)
        .map((r) => r.top);
      const top = Math.min(bottom, ...tops);
      setClearance(Math.max(0, Math.round(bottom - top)));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const n of below()) observer.observe(n);
    return () => {
      observer.disconnect();
    };
  }, [stage, captionId]);
  return clearance;
}

/**
 * The caption strip. Rendered outside the stage section (so the stage's own text stays unique)
 * but laid over the same grid area; `stage` is that section, measured to clear the dock.
 */
export function Captions({
  narrator,
  stage,
}: {
  narrator: Narrator;
  stage?: RefObject<HTMLElement | null>;
}) {
  const { caption } = useNarrator(narrator);
  const clearance = useDockClearance(stage, caption?.id);
  // Shown whole at once (muted, no speech): the phrases stagger in instead.
  const atOnce = caption !== null && caption.reached >= caption.phrases.length;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Narration"
      className={styles["captions"]}
      style={{ "--dock-clearance": `${String(clearance)}px` } as CSSProperties}
    >
      {caption && (
        <p key={caption.id} className={styles["line"]} data-at-once={atOnce}>
          {caption.phrases.map((phrase, i) => (
            <span
              key={i}
              className={styles["phrase"]}
              data-on={i <= caption.reached}
              style={{ "--i": i } as CSSProperties}
            >
              {i > 0 ? " " : ""}
              {phrase}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

export function MuteButton({ narrator }: { narrator: Narrator }) {
  const { muted } = useNarrator(narrator);
  return (
    <button
      type="button"
      className={styles["mute"]}
      aria-label="Mute narration"
      aria-pressed={muted}
      title={
        muted
          ? "Narration and sounds are off: click to turn them on"
          : "Mute the spoken narration and sound effects"
      }
      onClick={() => {
        narrator.setMuted(!muted);
      }}
    >
      <svg className={styles["icon"]} viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3 8h3l4-3.5v11L6 12H3z" fill="currentColor" />
        {muted ? (
          <path d="M13 7.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.6" fill="none" />
        ) : (
          <path
            d="M13 7.5a3.5 3.5 0 0 1 0 5M15.2 5.3a6.6 6.6 0 0 1 0 9.4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        )}
      </svg>
      {/* A toggle keeps its name; pressed (filled with ink) means muted. */}
      <span className={styles["label"]}>Mute</span>
    </button>
  );
}
