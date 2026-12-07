// PK-53: fold MapLibre's compact map credits to the ⓘ button five seconds after they open, on
// maps up to 640 px wide. On a phone they otherwise cover the bottom third of the stage until the
// first drag. The OSMF Attribution Guidelines §1.3 do not let them start hidden; §1.5.2 allows a
// collapse "automatically after five seconds" or on map interaction (MapLibre's own first-drag
// collapse stays). See docs/research/tech/osmf-attribution-autocollapse.md.

/** OSMF Attribution Guidelines §1.5.2. */
export const CREDITS_COLLAPSE_MS = 5_000;
/** MapLibre's own compact breakpoint (AttributionControl._updateCompact). */
export const CREDITS_NARROW_MAX_PX = 640;

const SHOW = "maplibregl-compact-show";

/**
 * Fold the credits once, five seconds after MapLibre first opens them (they open only when a
 * source brings attribution text), if the map is then at most 640 px wide. Folding removes
 * `maplibregl-compact-show`, as MapLibre's first-drag collapse does, so ⓘ shows them again. A tap
 * on ⓘ before then hands the credits to the user and cancels the fold. Returns a dispose function.
 */
export function autoCollapseCredits(credits: Element | null, mapWidth: () => number): () => void {
  if (!credits) return () => undefined;
  // Only the ⓘ button: a tap on the open text or a link must not keep the credits open.
  const button = credits.querySelector(".maplibregl-ctrl-attrib-button");
  let timer: number | undefined;

  const stop = () => {
    observer.disconnect();
    window.clearTimeout(timer);
    button?.removeEventListener("click", stop);
  };
  const fold = () => {
    stop();
    if (mapWidth() <= CREDITS_NARROW_MAX_PX) credits.classList.remove(SHOW);
  };
  const start = () => {
    if (timer !== undefined || !credits.classList.contains(SHOW)) return;
    observer.disconnect();
    timer = window.setTimeout(fold, CREDITS_COLLAPSE_MS);
  };

  const observer = new MutationObserver(start);
  observer.observe(credits, { attributeFilter: ["class"] });
  button?.addEventListener("click", stop);
  start();
  return stop;
}
