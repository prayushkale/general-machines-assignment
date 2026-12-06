// PK-73: the design dock floats over the bottom of the stage on desktop (DESIGN.md §7.5) and hid
// MapLibre's bottom-corner controls, the map credit among them. This sets --dock-lift on the
// stage element: how far the dock reaches up over it (0 on phones, where the dock is a list under
// the map). Stage.module.css lifts those controls by it. A CSS variable rather than React state,
// so nothing re-renders as the dock grows, shrinks or is replaced.
import { useEffect, type RefObject } from "react";

export function useDockLift(stage: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = stage.current;
    const section = el?.parentElement;
    if (!el || !section || typeof ResizeObserver === "undefined") return;
    let dock: Element | null = null;
    const measure = () => {
      const top = dock?.getBoundingClientRect().top;
      const bottom = el.getBoundingClientRect().bottom;
      const lift = top === undefined ? 0 : Math.max(0, Math.round(bottom - top));
      el.style.setProperty("--dock-lift", `${String(lift)}px`);
    };
    const sizes = new ResizeObserver(measure);
    // The dock is the stage's sibling; an error boundary reset can replace it.
    const attach = () => {
      const next = section.querySelector("[data-dock]");
      if (next !== dock) {
        if (dock) sizes.unobserve(dock);
        dock = next;
        if (dock) sizes.observe(dock);
      }
      measure();
    };
    sizes.observe(el);
    attach();
    const swaps = new MutationObserver(attach);
    swaps.observe(section, { childList: true });
    return () => {
      sizes.disconnect();
      swaps.disconnect();
    };
  }, [stage]);
}
