// Stage Empty state (DESIGN §8, CHK010): no plot yet, also the first load (PK-57). A raised
// card over the top-down map: draw a plot, try the one example, find an empty lot, or search a
// place. PK-100 AC1: with the 3D view working these are the ONLY first-load actions; the Plot
// panel and the cuts rail wait until there is a plot or drawing starts.
import type { Place } from "../data/photon.ts";
import { EXAMPLE_LABEL, EXAMPLE_PRESET_ID } from "../state/presets.ts";
import type { AppStore } from "../state/store.ts";
import { FindLotButton } from "./LotFinder.tsx";
import type { LotFinder } from "./lotFinder.ts";
import { PlaceSearch } from "./PlaceSearch.tsx";
import styles from "./Stage.module.css";

export function EmptyStage({
  store,
  finder,
  search,
}: {
  store: AppStore;
  finder?: LotFinder | undefined;
  /** Place search (Photon); absent in tests that do not need it. */
  search?: ((query: string, signal: AbortSignal) => Promise<Place[]>) | undefined;
}) {
  const { startDrawing, setPreset, goTo } = store.getState();
  return (
    <div className={styles["emptyCard"]} role="region" aria-label="No plot yet">
      {/* #19 Animated empty state: four survey pegs, and the red string line running round them
          (the "String line" signature in miniature). Decoration only. */}
      <svg className={styles["emptyArt"]} viewBox="0 0 120 64" aria-hidden="true">
        <path className={styles["emptyGround"]} d="M4 60 H116" />
        <path className={styles["emptyString"]} d="M22 46 L52 14 L104 22 L86 54 Z" pathLength={1} />
        {[
          [22, 46],
          [52, 14],
          [104, 22],
          [86, 54],
        ].map(([x, y], i) => (
          <circle
            key={String(i)}
            className={styles["emptyPeg"]}
            cx={x}
            cy={y}
            r="3"
            style={{ "--i": i } as React.CSSProperties}
          />
        ))}
      </svg>
      <p>Click the corners of your plot, or try the example.</p>
      <div className={styles["emptyActions"]}>
        <button
          type="button"
          className={`${styles["primaryButton"] ?? ""} ${styles["tape"] ?? ""}`}
          onClick={startDrawing}
        >
          Draw a plot
        </button>
        <button
          type="button"
          className={styles["messageButton"]}
          onClick={() => {
            setPreset(EXAMPLE_PRESET_ID);
          }}
        >
          {EXAMPLE_LABEL}
        </button>
        {/* PK-64: an OSM "possibly vacant" lot as the plot. */}
        {finder && (
          <FindLotButton store={store} finder={finder} className={styles["messageButton"]} />
        )}
      </div>
      {search && (
        <div className={styles["emptySearch"]}>
          <PlaceSearch
            search={search}
            onPick={(place) => {
              goTo(place.lngLat);
            }}
          />
        </div>
      )}
    </div>
  );
}
