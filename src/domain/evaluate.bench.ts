// Contract G11, as revised for Story 7 (decision, user 2026-12-06): on the benchmark plot,
// `evaluate` with "recommend" (all five types) p95 ≤ 50 ms; on a 100-corner plot, one type
// p95 ≤ 50 ms, because the shell evaluates "Recommend one" a type per animation frame there.
// Run with `pnpm bench`; the table's p99 bounds p95 from above.
import { test } from "vitest";
import { evaluate, type EvaluationInput } from "./evaluate.ts";
import { RULESETS } from "./index.ts";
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

test("G11", { timeout: 600_000 }, async ({ bench }) => {
  await bench.compare(
    bench("benchmark plot, recommend (five types)", () => {
      evaluate(input(SQUARE_80, "recommend"));
    }),
    ...(["office-retail", "condo", "hotel-retail", "retail-leisure", "mixed"] as const).map((t) =>
      bench(`100 corners, ${t}`, () => {
        evaluate(input(PLOT_100, t));
      }),
    ),
    { iterations: 20 },
  );
});
