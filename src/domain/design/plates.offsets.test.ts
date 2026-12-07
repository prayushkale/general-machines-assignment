// shrinkToArea's cost (contract G11, PK-77): every clipper offset of a 100-corner outline costs
// about 0.4 ms, and one evaluation shrinks the same ground and basement to ~120 targets. The
// area of an inward miter offset is close to quadratic in the distance, so once a few offsets
// of the same rings are known, interpolating through them should land inside the 0.25 m² window
// with one new offset. This pins that count; plates.test.ts pins the result.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { totalArea } from "../geometry/clip.ts";
import type { Vec2 } from "../types.ts";
import { SHORT_BY_M2, shrinkToArea, type Rings } from "./plates.ts";

const spy = vi.hoisted(() => ({ calls: 0 }));
vi.mock("clipper2-ts", async (importOriginal) => {
  const m = await importOriginal<typeof import("clipper2-ts")>();
  return {
    ...m,
    inflatePathsD: (...args: Parameters<typeof m.inflatePathsD>) => {
      spy.calls++;
      return m.inflatePathsD(...args);
    },
  };
});

const gon100 = (): Rings => [
  Array.from({ length: 100 }, (_, i): Vec2 => {
    const a = (2 * Math.PI * i) / 100;
    const r = 45 + 2 * Math.sin(7 * a);
    return [r * Math.cos(a), r * Math.sin(a)];
  }),
];

/** Offsets taken by one shrink, checking it still lands in [target − SHORT_BY_M2, target]. */
function offsetsFor(rings: Rings, target: number): number {
  const before = spy.calls;
  const area = totalArea(shrinkToArea(rings, target));
  expect(area).toBeLessThanOrEqual(target);
  expect(area).toBeGreaterThanOrEqual(target - SHORT_BY_M2);
  return spy.calls - before;
}

describe("shrinkToArea offsets (G11 cost)", () => {
  beforeEach(() => {
    spy.calls = 0;
  });

  it("a warm search (targets near ones already solved) takes one offset per target", () => {
    const rings = gon100();
    const full = totalArea(rings);
    // Warm up the per-rings cache, as the parking bisection does with its first builds.
    for (const share of [0.9, 0.7, 0.5]) offsetsFor(rings, full * share);
    // Then targets between those, like later bisection rounds: one offset each.
    const counts = [0.85, 0.8, 0.75, 0.65, 0.6, 0.55].map((s) => offsetsFor(rings, full * s));
    expect(counts).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("a cold search on the 100-corner outline takes at most three offsets", () => {
    const full = totalArea(gon100());
    for (const share of [0.95, 0.7, 0.4]) {
      expect(offsetsFor(gon100(), full * share), String(share)).toBeLessThanOrEqual(3);
    }
  });
});
