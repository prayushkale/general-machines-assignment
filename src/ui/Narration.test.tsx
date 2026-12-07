// S14 AC1 / AC3: the caption strip (aria-live) and the mute button.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLine } from "../audio/lines.ts";
import { createNarrator, MUTE_KEY } from "../audio/narrator.ts";
import { Captions, MuteButton } from "./Narration.tsx";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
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

// PK-73: on phones MapLibre's map credit sits at the bottom of the map, where the captions were
// drawn over it. The strip clears whichever is higher: the dock or the credit.
describe("Captions clearance", () => {
  function Stage({ narrator }: { narrator: ReturnType<typeof createNarrator> }) {
    const stage = useRef<HTMLElement>(null);
    return (
      <>
        <section ref={stage} data-testid="stage">
          <div className="maplibregl-ctrl-attrib" data-testid="credit" />
          <section data-dock data-testid="dock" />
        </section>
        <Captions narrator={narrator} stage={stage} />
      </>
    );
  }

  /** Boxes by test id ([top, bottom]); anything unlisted is a hidden (all-zero) box. */
  function clearanceWith(boxes: Record<string, [number, number]>) {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      const [top, bottom] = boxes[this.getAttribute("data-testid") ?? ""] ?? [0, 0];
      return { top, bottom, height: bottom - top } as DOMRect;
    });
    const narrator = createNarrator({ synth: null, storage: localStorage, gestureTarget: window });
    render(<Stage narrator={narrator} />);
    act(() => {
      narrator.say(LINE);
    });
    const region = screen.getByRole("status", { name: "Narration" });
    return region.style.getPropertyValue("--dock-clearance");
  }

  it("sits above the map credit when the credit is higher than the dock", () => {
    expect(clearanceWith({ stage: [0, 1200], credit: [420, 470], dock: [480, 1200] })).toBe(
      "780px",
    );
  });

  // MapLibre hides the credit (maplibregl-attrib-empty) until a source with attribution loads; a
  // hidden box measures 0, which must not lift the captions off the top of the stage.
  it("ignores a hidden map credit", () => {
    expect(clearanceWith({ stage: [0, 1200], dock: [480, 1200] })).toBe("720px");
  });
});

describe("MuteButton", () => {
  // Spec 003 S17 AC1 / AC3 / AC6: one button, pressed (muted) on a first visit.
  it("starts pressed with no saved choice, toggles and remembers it", () => {
    const narrator = setup();
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    const button = screen.getByRole("button", { name: "Mute narration" });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(narrator.get().muted).toBe(true);
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(localStorage.getItem(MUTE_KEY)).toBe("on");
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(narrator.get().muted).toBe(true);
    expect(localStorage.getItem(MUTE_KEY)).toBe("muted");
  });

  it("starts unpressed when sound was turned on before (AC4)", () => {
    localStorage.setItem(MUTE_KEY, "on");
    setup();
    expect(
      screen.getByRole("button", { name: "Mute narration" }).getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("captions still show while muted on a first visit (AC2)", () => {
    const narrator = setup();
    act(() => {
      narrator.say(LINE);
    });
    expect(screen.getByRole("status", { name: "Narration" }).textContent).toContain(
      "Building ready:",
    );
  });
});
