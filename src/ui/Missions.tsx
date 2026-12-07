// First-use step tracker, "missions" (spec 002 § S15 AC1): a small card at the top of the rail
// listing find a lot → draw it → choose a type → watch it build. Steps tick off as they happen
// (from the store, "Find an empty lot" and the build), the next one shows its hint, and the card
// can be hidden for good. No badges, score or challenge (AC3).
import { useEffect, useSyncExternalStore } from "react";
import { onBuildReady } from "../state/build.ts";
import type { AppStore } from "../state/store.ts";
import type { LotFinder } from "./lotFinder.ts";
import {
  MISSIONS,
  missionsFromFinder,
  missionsFromStore,
  type Missions as MissionsStore,
} from "./missions.ts";
import styles from "./Missions.module.css";

/** Ticks the steps off as they happen. PK-100: App runs it all the time, because the card itself
 * now sits in the Plot panel, which is hidden on first load while the first step happens. */
export function useMissionTracking(
  store: AppStore,
  finder: LotFinder,
  missions: MissionsStore,
): void {
  // Only `dismissed`: a step ticking off must not re-render the caller (App).
  const dismissed = useSyncExternalStore(missions.subscribe, () => missions.get().dismissed);
  useEffect(() => {
    if (dismissed) return;
    const offStore = store.subscribe((next, prev) => {
      for (const id of missionsFromStore(prev, next)) missions.complete(id);
    });
    const offFinder = finder.subscribe((next, prev) => {
      for (const id of missionsFromFinder(prev, next)) missions.complete(id);
    });
    const offBuild = onBuildReady(() => {
      missions.complete("build");
    });
    return () => {
      offStore();
      offFinder();
      offBuild();
    };
  }, [store, finder, missions, dismissed]);
}

/** The steps card. It only shows them: whoever renders it runs useMissionTracking (App does). */
export function Missions({
  missions,
  inline = false,
}: {
  missions: MissionsStore;
  /** Inside another card (the Plot panel): a flat tinted block, never a card in a card. */
  inline?: boolean;
}) {
  const { done, dismissed } = useSyncExternalStore(missions.subscribe, missions.get);
  // Inside the Plot card it is a sub-section of that card's h2.
  const Title = inline ? "h3" : "h2";

  if (dismissed) return null;
  const next = MISSIONS.find((m) => !done.includes(m.id));
  const allDone = next === undefined;

  return (
    <section
      className={styles["card"]}
      aria-labelledby="missions-title"
      data-all-done={allDone}
      data-inline={inline || undefined}
    >
      <div className={styles["head"]}>
        <Title id="missions-title" className={styles["title"]}>
          First steps
        </Title>
        <span className={styles["count"]}>
          {done.length} of {MISSIONS.length}
        </span>
        <button
          type="button"
          className={styles["close"]}
          aria-label="Hide first steps"
          title="Hide these steps (they stay hidden)"
          onClick={() => {
            missions.dismiss();
          }}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8m0-8l-8 8" stroke="currentColor" strokeWidth="1.6" fill="none" />
          </svg>
        </button>
      </div>
      <ol className={styles["steps"]} aria-label="Steps">
        {MISSIONS.map((m, i) => {
          const isDone = done.includes(m.id);
          const isNext = m.id === next?.id;
          return (
            <li
              key={m.id}
              className={styles["step"]}
              data-done={isDone}
              {...(isNext && { "aria-current": "step" as const })}
            >
              <span className={styles["mark"]} aria-hidden="true">
                {isDone ? "✓" : String(i + 1)}
              </span>
              <span className={styles["label"]}>
                {m.label}
                {isDone && <span className={styles["srOnly"]}> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className={styles["note"]}>
        {allDone ? "You've seen the whole loop. Try another plot, or hide this." : next.hint}
      </p>
    </section>
  );
}
