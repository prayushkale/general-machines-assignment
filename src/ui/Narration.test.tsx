// S14 AC1 / AC3: the caption strip (aria-live) and the mute button.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildLine } from "../audio/lines.ts";
import { createNarrator, MUTE_KEY } from "../audio/narrator.ts";
import { Captions, MuteButton } from "./Narration.tsx";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const LINE = buildLine({
  buildingType: "Hotel with retail below",
  typology: "Slab",
  feasible: true,
  floorsAbove: 12,
  totalGfaM2: 9_000,
  gfaCapM2: 10_000,
  limitedBy: "the height limit",
});

function setup() {
  // No speech synthesis in jsdom: captions only, as when muted.
  const narrator = createNarrator({ synth: null, storage: localStorage, gestureTarget: window });
  render(
    <>
      <MuteButton narrator={narrator} />
      <Captions narrator={narrator} />
    </>,
  );
  return narrator;
}

describe("Captions", () => {
  it("is a polite live region that shows the line being narrated", () => {
    const narrator = setup();
    const region = screen.getByRole("status", { name: "Narration" });
    expect(region.getAttribute("aria-live")).toBe("polite");
    expect(region.textContent).toBe("");
    act(() => {
      narrator.say(LINE);
    });
    expect(region.textContent).toContain("Building ready: Hotel with retail below, slab.");
    expect(region.textContent).toContain("90% of the allowed floor area.");
  });
});

describe("MuteButton", () => {
  it("is on by default, toggles mute and remembers it", () => {
    const narrator = setup();
    const button = screen.getByRole("button", { name: "Mute narration" });
    expect(button.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(narrator.get().muted).toBe(true);
    expect(localStorage.getItem(MUTE_KEY)).toBe("muted");
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(localStorage.getItem(MUTE_KEY)).toBe("on");
  });
});
