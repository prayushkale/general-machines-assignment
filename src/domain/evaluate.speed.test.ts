// Contract G11 as a gate that can fail (Stage 9 C2), revised for Story 7 (decision, user
// 2026-12-06). Runs alone via `pnpm test:speed` (vitest.speed.config.ts), never inside the
// parallel `pnpm test`. `pnpm bench` (evaluate.bench.ts) measures and reports; this asserts:
// - benchmark plot, "recommend" (all five types in one call): p95 ≤ 50 ms;
// - 100-corner plot, one type (the shell evaluates "Recommend one" a type per frame there):
//   p95 ≤ 150 ms. That is 3 × the 50 ms target, as headroom for slower shared CI machines (this
//   laptop measures about 22–50 ms; the GitHub runner about 2.5 × that, 51–108 ms on PR #9, so
//   2 × failed there); it still catches a real slowdown (the old solver took 225–754 ms here). The 50 ms figure for
//   100 corners is measured and reported by `pnpm bench`, not gated.
// PK-77: the PK-55/PK-56 podium rules pushed office-retail and hotel-retail to 153–164 ms on the
// runner (70–76 ms here). The parking search now interpolates instead of bisecting, and
// shrinkToArea models area against offset, so both take 38–42 ms here (−45 %), back under the
// limit with margin. The limit itself is unchanged.
import { describe, expect, it } from "vitest";
import { evaluate, type EvaluationInput } from "./evaluate.ts";
import { RULESETS } from "./index.ts";
import { RECOMMENDABLE } from "./recommend.ts";
import { DEFAULT_ASSUMPTIONS } from "./scenario/assumptions.ts";
import type { BuildingType } from "./scenario/scenario.ts";
import type { Vec2 } from "./types.ts";

/** The Ratchadamri benchmark plot: 80 m × 80 m, edge 3 on a 30 m road. */
const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];

/** About 6,400 m² like the benchmark plot, with 100 corners on a gently wobbling outline. */
const PLOT_100: Vec2[] = Array.from({ length: 100 }, (_, i) => {
  const a = (2 * Math.PI * i) / 100;
  const r = 45 + 2 * Math.sin(7 * a);
  return [r * Math.cos(a), r * Math.sin(a)];
});

const input = (plotLocal: Vec2[], buildingType: BuildingType): EvaluationInput => ({
  plotLocal,
  frontageEdge: 3,
  roadWidthM: 30,
  zone: RULESETS["พ.5"],
  zoneIsWhatIf: false,
  nearStation: false,
  buildingType,
  assumptions: DEFAULT_ASSUMPTIONS,
});

/**
 * p95 of `runs` timed calls, after a few untimed warm-up calls (JIT). The best of 3 attempts, so
 * one burst of load from elsewhere on the machine does not fail the gate; a real slowdown does.
 */
function p95(fn: () => void, runs = 40): number {
  for (let i = 0; i < 3; i++) fn();
  let best = Infinity;
  for (let attempt = 0; attempt < 3; attempt++) {
    const times: number[] = [];
    for (let i = 0; i < runs; i++) {
      const t0 = performance.now();
      fn();
      times.push(performance.now() - t0);
    }
    times.sort((x, y) => x - y);
    best = Math.min(best, times[Math.ceil(0.95 * runs) - 1] as number);
  }
  return best;
}

describe("G11 speed gate", { timeout: 60_000 }, () => {
  it("benchmark plot, Recommend one (five types): p95 ≤ 50 ms", () => {
    const ms = p95(() => evaluate(input(SQUARE_80, "recommend")));
    console.info(`G11 benchmark plot, recommend: p95 ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThanOrEqual(50);
  });

  it.each(RECOMMENDABLE)("100 corners, %s: p95 ≤ 150 ms (3 × headroom)", (type) => {
    const ms = p95(() => evaluate(input(PLOT_100, type)), 20);
    console.info(`G11 100 corners, ${type}: p95 ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThanOrEqual(150);
  });
});
