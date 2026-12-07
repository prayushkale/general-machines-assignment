// PK-53: fold MapLibre's compact map credits to the ⓘ button five seconds after they open, on
// maps up to 640 px wide. On a phone they otherwise cover the bottom third of the stage until the
// first drag. The OSMF Attribution Guidelines §1.3 do not let them start hidden; §1.5.2 allows a
// collapse "automatically after five seconds" or on map interaction (MapLibre's own first-drag
// collapse stays). See docs/research/tech/osmf-attribution-autocollapse.md.
// PK-92: also on maps up to 480 px tall, however wide. Below 1024 px wide the "No plot yet" card
// sits at the bottom of the stage and covers the middle of the open credits line on maps up to
// about 430 px tall (a phone held sideways, 844×390: about 200 px; 1000×820: 426 px).

/** OSMF Attribution Guidelines §1.5.2. */
export const CREDITS_COLLAPSE_MS = 5_000;
/** MapLibre's own compact breakpoint (AttributionControl._updateCompact). */
export const CREDITS_NARROW_MAX_PX = 640;
/** On a map this short or shorter the "No plot yet" card can cover the open credits (PK-92). */
export const CREDITS_SHORT_MAX_PX = 480;

const SHOW = "maplibregl-compact-show";

/**
 * Fold the credits once, five seconds after MapLibre first opens them (they open only when a
 * source brings attribution text), if the map is then at most 640 px wide or 480 px tall. Folding
 * removes `maplibregl-compact-show`, as MapLibre's first-drag collapse does, so ⓘ shows them
 * again. A tap on ⓘ before then hands the credits to the user and cancels the fold. Returns a
 * dispose function.
 */
export function autoCollapseCredits(
  credits: Element | null,
  mapSize: () => { width: number; height: number },
): () => void {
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
    const { width, height } = mapSize();
    if (width <= CREDITS_NARROW_MAX_PX || height <= CREDITS_SHORT_MAX_PX) {
      credits.classList.remove(SHOW);
    }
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
