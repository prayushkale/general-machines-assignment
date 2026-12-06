// PK-63 (spec 002 §S9): the large centred zone label. It is real text (AC3), fully shown when
// zoomed out to 14 or less (AC1), and fades with the zoom as the map is zoomed in (AC2).
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import type { StageMap } from "../map/maplibre.ts";
import { ZONE_LABEL, ZoneIntro } from "./ZoneIntro.tsx";

afterEach(cleanup);

/** A stand-in map whose zoom the test drives. */
function zoomingMap(zoom: number) {
  let listener: ((z: number) => void) | null = null;
  const off = vi.fn(() => {
    listener = null;
  });
  const map = {
    camera: () => ({ center: [100.54, 13.745], zoom, bearing: 0, pitch: 0 }),
    onZoom: (l: (z: number) => void) => {
      listener = l;
      l(zoom);
      return off;
    },
  } as unknown as StageMap;
  return {
    map,
    off,
    zoomTo: (z: number) => {
      act(() => listener?.(z));
    },
  };
}

const label = () =>
  screen.getByText((_, el) => el?.textContent === ZONE_LABEL && el.tagName === "P");

it("AC1/AC3: names the zone in real text", () => {
  expect(ZONE_LABEL).toBe("พ.5 Commercial · Central Bangkok (Silom · Sathorn · Ratchaprasong)");
  const { map } = zoomingMap(13.6);
  render(<ZoneIntro stageMap={map} />);
  expect(label()).toBeTruthy();
  expect(label().style.opacity).toBe("1");
  expect(label().getAttribute("aria-hidden")).toBeNull();
});

it("AC2: fades with the zoom and is gone (and hidden from screen readers) by zoom 15", () => {
  const { map, zoomTo } = zoomingMap(14);
  render(<ZoneIntro stageMap={map} />);
  zoomTo(14.5);
  expect(Number(label().style.opacity)).toBeCloseTo(0.5, 2);
  zoomTo(15.2);
  expect(label().style.opacity).toBe("0");
  expect(label().getAttribute("aria-hidden")).toBe("true");
  zoomTo(13);
  expect(label().style.opacity).toBe("1");
});

it("starts at the map's zoom: no full-strength flash before the first zoom event", () => {
  const { map } = zoomingMap(17);
  // The first render, before any effect runs.
  const html = renderToString(<ZoneIntro stageMap={map} />);
  expect(html).toContain("opacity:0");
  expect(html).toContain('aria-hidden="true"');
});

it("stays at the top while there is no confirmed plot (the card, or drawing one)", () => {
  const { map } = zoomingMap(13);
  const { rerender } = render(<ZoneIntro stageMap={map} atTop />);
  expect(label().hasAttribute("data-at-top")).toBe(true);
  rerender(<ZoneIntro stageMap={map} />);
  expect(label().hasAttribute("data-at-top")).toBe(false);
});

it("stops listening when it unmounts", () => {
  const { map, off } = zoomingMap(13);
  const { unmount } = render(<ZoneIntro stageMap={map} />);
  unmount();
  expect(off).toHaveBeenCalledTimes(1);
});
