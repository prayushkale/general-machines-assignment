// Game feel (spec 002 § S15 AC2): plays the corner click and the floor-landing thunks, and shows
// a short celebration when every rule passes. The celebration waits for the building to land, so
// it never talks over the build; a result restored on load is not celebrated.
import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import type { Sfx } from "../audio/sfx.ts";
import { buildProgress, onBuildReady } from "../state/build.ts";
import type { AppStore } from "../state/store.ts";
import styles from "./Juice.module.css";
import {
  celebrationKey,
  cornerAdded,
  designKey,
  floorCount,
  selectedFails,
  thunkTimes,
} from "./juice.ts";

/** How long the celebration stays. */
const CELEBRATE_MS = 2400;
/** The small squares that burst out of the chip (survey-peg confetti), and their directions. */
const BITS = Array.from({ length: 10 }, (_, i) => (i * 360) / 10 + (i % 2 ? 12 : 0));

export function Juice({ store, sfx }: { store: AppStore; sfx: Sfx }) {
  /** Changes with every celebration, so the burst replays; null when none is showing. */
  const [celebration, setCelebration] = useState<number | null>(null);

  useEffect(() => {
    let thunks: ReturnType<typeof setTimeout>[] = [];
    const stopThunks = () => {
      for (const t of thunks) clearTimeout(t);
      thunks = [];
    };
    let hide: ReturnType<typeof setTimeout> | undefined;
    let count = 0;

    // Each result is celebrated once: the one on screen at mount is not news, and switching
    // back to a design, Cancel, Undo or the same example again does not replay it. A result
    // that fails is forgotten, so fixing it is celebrated again.
    const celebrated = new Set<string>();
    const mounted = celebrationKey(store.getState());
    if (mounted) celebrated.add(mounted);
    /** The place whose build last landed; forgotten when the plot goes. */
    let built = store.getState().lastValidInput?.placeKey ?? null;
    const check = () => {
      const s = store.getState();
      if (!s.lastValidInput) built = null;
      const key = designKey(s);
      // No result, or a half-typed input: says nothing about the design.
      if (key === null) return;
      if (selectedFails(s)) {
        celebrated.delete(key);
        return;
      }
      if (celebrated.has(key)) return;
      // A new place celebrates once its building has landed.
      if (s.lastValidInput?.placeKey !== built || buildProgress.get().playing) return;
      celebrated.add(key);
      sfx.chime();
      count += 1;
      setCelebration(count);
      clearTimeout(hide);
      hide = setTimeout(() => {
        setCelebration(null);
      }, CELEBRATE_MS);
    };

    const offStore = store.subscribe((next, prev) => {
      if (cornerAdded(prev, next)) sfx.click();
      check();
    });
    let playing = buildProgress.get().playing;
    const offBuild = buildProgress.subscribe(() => {
      const now = buildProgress.get().playing;
      if (now === playing) return;
      playing = now;
      stopThunks();
      if (!now) return;
      const s = store.getState();
      const design = s.lastValid?.designs.find((d) => d.typology === s.scenario.selectedDesign);
      if (!design) return;
      thunks = thunkTimes(floorCount(design)).map((ms) =>
        setTimeout(() => {
          // The build runs on animation frames, which stop in a hidden tab: so do the thunks.
          if (!document.hidden) sfx.thunk();
        }, ms),
      );
    });
    const offReady = onBuildReady(({ key }) => {
      built = key;
      check();
    });
    return () => {
      offStore();
      offBuild();
      offReady();
      stopThunks();
      clearTimeout(hide);
    };
  }, [store, sfx]);

  return (
    <div role="status" aria-label="Celebration" className={styles["layer"]}>
      {celebration !== null && (
        <p key={celebration} className={styles["chip"]}>
          <span className={styles["burst"]} aria-hidden="true">
            {BITS.map((deg, i) => (
              <span
                key={i}
                className={styles["bit"]}
                style={{ "--deg": `${String(deg)}deg`, "--i": i } as CSSProperties}
              />
            ))}
          </span>
          <span className={styles["tick"]} aria-hidden="true">
            ✓
          </span>
          Every rule passes
        </p>
      )}
    </div>
  );
}
