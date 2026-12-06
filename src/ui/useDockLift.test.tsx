// PK-73: the design dock floats over the bottom of the stage on desktop and hid MapLibre's map
// credit (OpenStreetMap / OpenFreeMap attribution). useDockLift publishes how much of the stage
// the dock covers as --dock-lift, which Stage.module.css uses to lift the bottom-corner controls.
import { act, cleanup, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDockLift } from "./useDockLift.ts";

type Box = { top: number; bottom: number };
const boxes = new Map<Element, Box>();
let observers: { cb: ResizeObserverCallback; targets: Set<Element> }[] = [];

class FakeResizeObserver {
  private readonly entry: { cb: ResizeObserverCallback; targets: Set<Element> };
  constructor(cb: ResizeObserverCallback) {
    this.entry = { cb, targets: new Set() };
    observers.push(this.entry);
  }
  observe(el: Element) {
    this.entry.targets.add(el);
  }
  unobserve(el: Element) {
    this.entry.targets.delete(el);
  }
  disconnect() {
    this.entry.targets.clear();
  }
}

/** Resize `el`, then run every observer watching it (as the browser would). */
function resize(el: Element, box: Box) {
  boxes.set(el, box);
  for (const o of observers) {
    if (o.targets.has(el)) o.cb([], o as unknown as ResizeObserver);
  }
}

beforeEach(() => {
  observers = [];
  boxes.clear();
  vi.stubGlobal("ResizeObserver", FakeResizeObserver);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const b = boxes.get(this) ?? { top: 0, bottom: 0 };
    return { top: b.top, bottom: b.bottom } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Harness({ dock = true, docked = "a" }: { dock?: boolean; docked?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  useDockLift(stage);
  return (
    <section>
      <div ref={stage} data-testid="stage" />
      {dock && <section key={docked} data-dock data-testid="dock" />}
    </section>
  );
}

const lift = (el: HTMLElement) => el.style.getPropertyValue("--dock-lift");

describe("useDockLift", () => {
  it("sets --dock-lift to the height of stage the dock covers, and follows the dock's size", () => {
    const { getByTestId } = render(<Harness />);
    const stage = getByTestId("stage");
    const dock = getByTestId("dock");
    act(() => {
      boxes.set(stage, { top: 56, bottom: 900 });
      resize(dock, { top: 860, bottom: 884 });
    });
    expect(lift(stage)).toBe("40px");
    act(() => {
      resize(dock, { top: 700, bottom: 884 });
    });
    expect(lift(stage)).toBe("200px");
  });

  it("is 0 when the dock sits below the stage (phones: the dock is a list under the map)", () => {
    const { getByTestId } = render(<Harness />);
    const stage = getByTestId("stage");
    act(() => {
      boxes.set(stage, { top: 56, bottom: 478 });
      resize(getByTestId("dock"), { top: 490, bottom: 1200 });
    });
    expect(lift(stage)).toBe("0px");
  });

  it("stops watching on unmount", () => {
    const { unmount } = render(<Harness />);
    expect(observers.some((o) => o.targets.size > 0)).toBe(true);
    unmount();
    expect(observers.every((o) => o.targets.size === 0)).toBe(true);
  });

  it("follows a dock that is replaced (a remount) and is 0 with no dock", async () => {
    const { getByTestId, rerender, queryByTestId } = render(<Harness docked="a" />);
    const stage = getByTestId("stage");
    boxes.set(stage, { top: 0, bottom: 900 });
    rerender(<Harness docked="b" />);
    // MutationObserver callbacks are microtasks.
    await act(async () => {
      await Promise.resolve();
    });
    act(() => {
      resize(getByTestId("dock"), { top: 800, bottom: 884 });
    });
    expect(lift(stage)).toBe("100px");
    rerender(<Harness dock={false} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(queryByTestId("dock")).toBeNull();
    expect(lift(stage)).toBe("0px");
  });
});
