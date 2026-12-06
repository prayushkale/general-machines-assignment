// Narration UI (spec 002 § S14, DESIGN.md §7 #23): the caption strip, bottom-centre of the stage,
// and the mute button in the top bar. Captions reveal phrase by phrase as they are spoken (blur
// in); the whole line is in the live region at once, so a screen reader reads it once.
import type { CSSProperties } from "react";
import { useSyncExternalStore } from "react";
import type { Narrator } from "../audio/narrator.ts";
import styles from "./Narration.module.css";

function useNarrator(narrator: Narrator) {
  return useSyncExternalStore(narrator.subscribe, narrator.get);
}

export function Captions({ narrator }: { narrator: Narrator }) {
  const { caption } = useNarrator(narrator);
  // Shown whole at once (muted, no speech): the phrases stagger in instead.
  const atOnce = caption !== null && caption.reached >= caption.phrases.length;
  return (
    <div role="status" aria-live="polite" aria-label="Narration" className={styles["captions"]}>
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
      title={muted ? "Narration is muted: turn it back on" : "Mute the spoken narration"}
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
      <span>Mute</span>
    </button>
  );
}
