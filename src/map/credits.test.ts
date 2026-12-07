// PK-53: on a phone, MapLibre's compact map credits open on load and covered the bottom third of
// the stage until the first drag. The OSMF Attribution Guidelines §1.5.2 allow them to fold away
// "automatically after five seconds" (docs/research/tech/osmf-attribution-autocollapse.md).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { autoCollapseCredits, CREDITS_COLLAPSE_MS, CREDITS_NARROW_MAX_PX } from "./credits.ts";

const SHOW = "maplibregl-compact-show";

/** The control as MapLibre builds it: a <details> with an ⓘ <summary> button and the text. */
function credits(open: boolean): { el: HTMLElement; button: HTMLElement; link: HTMLElement } {
  const el = document.createElement("details");
  el.className = "maplibregl-ctrl maplibregl-ctrl-attrib";
  const button = document.createElement("summary");
  button.className = "maplibregl-ctrl-attrib-button";
  const inner = document.createElement("div");
  inner.className = "maplibregl-ctrl-attrib-inner";
  const link = document.createElement("a");
  link.textContent = "© OpenStreetMap contributors";
  inner.append(link);
  el.append(button, inner);
  if (open) openLikeMapLibre(el);
  document.body.append(el);
  return { el, button, link };
}

/** What MapLibre's _updateCompact does once the credits have text. */
function openLikeMapLibre(el: HTMLElement): void {
  el.setAttribute("open", "");
  el.classList.add("maplibregl-compact", SHOW);
}

/** MutationObserver callbacks run as microtasks. */
const flush = () => Promise.resolve();

describe("map credits fold away after five seconds on a phone (PK-53)", () => {
  let width = 375;
  const widthNow = () => width;

  beforeEach(() => {
    vi.useFakeTimers();
    width = 375;
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("follows the OSMF guideline: five seconds, on maps up to 640 px wide", () => {
    expect(CREDITS_COLLAPSE_MS).toBe(5_000);
    expect(CREDITS_NARROW_MAX_PX).toBe(640);
  });

  it("keeps the credits open for five seconds, then folds them to the ⓘ button", () => {
    const { el } = credits(true);
    autoCollapseCredits(el, widthNow);

    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS - 1);
    expect(el.classList.contains(SHOW)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(el.classList.contains(SHOW)).toBe(false);
    // Still the compact ⓘ control, so a tap shows the credits again.
    expect(el.classList.contains("maplibregl-compact")).toBe(true);
  });

  it("collapses at exactly 640 px", () => {
    width = CREDITS_NARROW_MAX_PX;
    const { el } = credits(true);
    autoCollapseCredits(el, widthNow);
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS);
    expect(el.classList.contains(SHOW)).toBe(false);
  });

  it("leaves wider maps as they are", () => {
    width = CREDITS_NARROW_MAX_PX + 1;
    const { el } = credits(true);
    autoCollapseCredits(el, widthNow);
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS * 3);
    expect(el.classList.contains(SHOW)).toBe(true);
  });

  it("counts the five seconds from when the credits first open, not from map creation", async () => {
    // The credits stay empty (and closed) until a source with attribution loads.
    const { el } = credits(false);
    autoCollapseCredits(el, widthNow);
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS * 2);

    openLikeMapLibre(el);
    await flush();
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS - 1);
    expect(el.classList.contains(SHOW)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(el.classList.contains(SHOW)).toBe(false);
  });

  it("does not reopen credits a drag already folded away", () => {
    const { el } = credits(true);
    autoCollapseCredits(el, widthNow);
    // MapLibre's _updateCompactMinimize on the first drag.
    el.classList.remove(SHOW);
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS);
    expect(el.classList.contains(SHOW)).toBe(false);
    expect(el.classList.contains("maplibregl-compact")).toBe(true);
  });

  it("never folds credits the user opened again with ⓘ", async () => {
    const { el, button } = credits(true);
    autoCollapseCredits(el, widthNow);
    // A drag folds them, then the user taps ⓘ to read them, before the five seconds are up.
    vi.advanceTimersByTime(1_000);
    el.classList.remove(SHOW);
    button.click();
    el.classList.add(SHOW);
    await flush();
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS * 3);
    expect(el.classList.contains(SHOW)).toBe(true);
  });

  it("still folds after a tap on the credits text or a link (only ⓘ hands them to the user)", () => {
    // Review finding: on a phone the open credits are a big target, easy to tap by mistake.
    const { el, link } = credits(true);
    autoCollapseCredits(el, widthNow);
    link.click();
    el.click();
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS);
    expect(el.classList.contains(SHOW)).toBe(false);
  });

  it("starts only one timer: a later reopen is left to the user", async () => {
    const { el } = credits(true);
    autoCollapseCredits(el, widthNow);
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS);
    expect(el.classList.contains(SHOW)).toBe(false);

    // Reopened (by ⓘ or MapLibre after a resize): stays open.
    el.classList.add(SHOW);
    await flush();
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS * 3);
    expect(el.classList.contains(SHOW)).toBe(true);
  });

  it("stops watching and timing when disposed", async () => {
    const closed = credits(false).el;
    const disposeClosed = autoCollapseCredits(closed, widthNow);
    disposeClosed();
    openLikeMapLibre(closed);
    await flush();
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS);
    expect(closed.classList.contains(SHOW)).toBe(true);

    const open = credits(true).el;
    const disposeOpen = autoCollapseCredits(open, widthNow);
    disposeOpen();
    vi.advanceTimersByTime(CREDITS_COLLAPSE_MS);
    expect(open.classList.contains(SHOW)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does nothing without a credits control", () => {
    expect(() => {
      autoCollapseCredits(null, widthNow)();
    }).not.toThrow();
  });
});
