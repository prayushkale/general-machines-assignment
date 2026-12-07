// PK-76: below 768 px the rail sits under the stage, but it comes first in the DOM, so the
// browser's scroll anchoring picks its anchor there even when the user is looking at the stage.
// When the design list between them grows (a plot loads), the page then scrolls down after the
// rail, taking the 3D view and Plan|3D off screen. While the stage is in the top half of the
// screen, the rail opts out of anchoring (`data-stage-in-view`, App.module.css) and the stage
// keeps its place. When the user is reading the rail, it stays the anchor and keeps still.
import { useEffect, type RefObject } from "react";

/** The attribute App.module.css keys `overflow-anchor: none` on. */
export const STAGE_IN_VIEW = "data-stage-in-view";

export function useStageAnchoring(
  stage: RefObject<HTMLElement | null>,
  rail: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const stageEl = stage.current;
    const railEl = rail.current;
    // No IntersectionObserver (jsdom): the browser's default anchoring, as before PK-76.
    if (!stageEl || !railEl || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry) railEl.toggleAttribute(STAGE_IN_VIEW, entry.isIntersecting);
      },
      // The top half of the viewport: where the user is looking.
      { rootMargin: "0px 0px -50% 0px" },
    );
    observer.observe(stageEl);
    return () => {
      observer.disconnect();
      railEl.removeAttribute(STAGE_IN_VIEW);
    };
  }, [stage, rail]);
}
