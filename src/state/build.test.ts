// PK-67: the build's progress (for the totals count-up) and the "build ready" event (AC4).
import { describe, expect, it, vi } from "vitest";
import {
  BUILD_READY,
  countUp,
  createBuildProgress,
  emitBuildReady,
  onBuildReady,
} from "./build.ts";

describe("build progress", () => {
  it("is idle with full totals until a build plays", () => {
    const p = createBuildProgress();
    expect(p.get()).toEqual({ playing: false, totals: 1 });
  });

  it("tells subscribers about each change, and stops after unsubscribe", () => {
    const p = createBuildProgress();
    const seen: number[] = [];
    const off = p.subscribe(() => seen.push(p.get().totals));
    p.set({ playing: true, totals: 0 });
    p.set({ playing: true, totals: 0.5 });
    off();
    p.set({ playing: false, totals: 1 });
    expect(seen).toEqual([0, 0.5]);
  });

  it("skips notifying when nothing changed", () => {
    const p = createBuildProgress();
    const listener = vi.fn();
    p.subscribe(listener);
    p.set({ playing: false, totals: 1 });
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("countUp", () => {
  it("is 0 at the start, the value at the end, and eases in between", () => {
    expect(countUp(1000, 0)).toBe(0);
    expect(countUp(1000, 1)).toBe(1000);
    const half = countUp(1000, 0.5);
    expect(half).toBeGreaterThan(500); // ease-out: most of the count early
    expect(half).toBeLessThan(1000);
  });
});

describe("build ready event", () => {
  it("is a window event listeners can subscribe to", () => {
    const listener = vi.fn();
    const off = onBuildReady(listener);
    emitBuildReady({ key: "ratchadamri" });
    expect(listener).toHaveBeenCalledWith({ key: "ratchadamri" });
    off();
    emitBuildReady({ key: "again" });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("has a stable name other features can use", () => {
    expect(BUILD_READY).toBe("build-ready");
  });
});
