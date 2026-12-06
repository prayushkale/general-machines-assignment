// Stage Empty state (DESIGN §8, CHK010): no plot yet. A raised card over the top-down map.
import { PRESETS } from "../state/presets.ts";
import type { AppStore } from "../state/store.ts";
import styles from "./Stage.module.css";

export function EmptyStage({ store }: { store: AppStore }) {
  const { startDrawing, setPreset } = store.getState();
  return (
    <div className={styles["emptyCard"]} role="region" aria-label="No plot yet">
      <p>Click the corners of your plot. Or start from a preset.</p>
      <div className={styles["emptyActions"]}>
        <button type="button" className={styles["primaryButton"]} onClick={startDrawing}>
          Draw a plot
        </button>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={styles["messageButton"]}
            onClick={() => {
              setPreset(p.id);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
