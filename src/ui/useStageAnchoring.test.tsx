// PK-76: the rail opts out of scroll anchoring only while the stage is in the top half of the
// screen. jsdom has no IntersectionObserver: a fake one, driven by hand.
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STAGE_IN_VIEW, useStageAnchoring } from "./useStageAnchoring.ts";

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void;

let observers: { callback: Callback; options: IntersectionObserverInit | undefined }[] = [];
const disconnect = vi.fn();

class FakeObserver {
  constructor(callback: Callback, options?: IntersectionObserverInit) {
    observers.push({ callback, options });
  }
  observe() {}
  disconnect() {
    disconnect();
  }
}

beforeEach(() => {
  observers = [];
  disconnect.mockClear();
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup() {
  const stage = { current: document.createElement("section") };
  const rail = { current: document.createElement("aside") };
  const hook = renderHook(() => {
    useStageAnchoring(stage, rail);
  });
  return { rail: rail.current, hook };
}

describe("useStageAnchoring", () => {
  it("marks the rail while the stage is in the top half of the screen, and only then", () => {
    const { rail } = setup();
    const [observer] = observers;
    expect(observer?.options?.rootMargin).toBe("0px 0px -50% 0px");
    expect(rail.hasAttribute(STAGE_IN_VIEW)).toBe(false);

    observer?.callback([{ isIntersecting: true }]);
    expect(rail.hasAttribute(STAGE_IN_VIEW)).toBe(true);

    observer?.callback([{ isIntersecting: false }]);
    expect(rail.hasAttribute(STAGE_IN_VIEW)).toBe(false);
  });

  it("uses the latest entry when several arrive at once", () => {
    const { rail } = setup();
    observers[0]?.callback([{ isIntersecting: false }, { isIntersecting: true }]);
    expect(rail.hasAttribute(STAGE_IN_VIEW)).toBe(true);
  });

  it("stops observing and clears the mark on unmount", () => {
    const { rail, hook } = setup();
    observers[0]?.callback([{ isIntersecting: true }]);
    hook.unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(rail.hasAttribute(STAGE_IN_VIEW)).toBe(false);
  });

  it("without IntersectionObserver leaves the browser's default anchoring", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { rail } = setup();
    expect(observers).toHaveLength(0);
    expect(rail.hasAttribute(STAGE_IN_VIEW)).toBe(false);
  });
});
