// Every in-range assumption set gives a sound result (Stage 9 T3; spec Edge Case: extreme
// values, FR-052): status ok, finite numbers, the low-rise limits below a 10 m road, floor area
// within its cap, and every feasible design's parking met.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  ASSUMPTION_FIELDS,
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  writeField,
  type AssumptionRange,
  type Assumptions,
  type BuildingType,
  type Vec2,
} from "./index.ts";
import { EXTRA_LARGE_M2, HIGH_RISE_M } from "./rules/limits.ts";

const SQUARE_40: Vec2[] = [
  [-20, -20],
  [20, -20],
  [20, 20],
  [-20, 20],
];

/** A value inside one field's range: either end, or anywhere between (whole for integers). */
const valueIn = (r: AssumptionRange): fc.Arbitrary<number> =>
  r.integer
    ? fc.integer({ min: r.min, max: r.max })
    : fc.oneof(
        fc.constantFrom(r.min, r.max),
        fc.double({ min: r.min, max: r.max, noNaN: true, noDefaultInfinity: true }),
      );

/** A valid mixed split: whole numbers adding up to 100, edges included. */
const split = fc
  .tuple(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }))
  .map(([a, b]) => {
    const retail = Math.min(a, b);
    const office = Math.max(a, b) - retail;
    return { retail, office, residential: 100 - retail - office };
  });

const assumptions: fc.Arbitrary<Assumptions> = fc
  .tuple(fc.tuple(...ASSUMPTION_FIELDS.map(valueIn)), split)
  .map(([values, mixedSplit]) =>
    ASSUMPTION_FIELDS.reduce<Assumptions>(
      (a, r, i) => writeField(a, r.field, values[i] as number),
      { ...DEFAULT_ASSUMPTIONS, mixedSplit },
    ),
  );

const TYPES: BuildingType[] = ["office-retail", "condo", "hotel-retail", "retail-leisure", "mixed"];

describe("any in-range assumptions", () => {
  it("give a sound result on a 30 m and an 8 m road", () => {
    fc.assert(
      fc.property(
        assumptions,
        fc.constantFrom(...TYPES),
        fc.constantFrom(30, 8),
        (a, buildingType, roadWidthM) => {
          const e = evaluate({
            plotLocal: SQUARE_40,
            frontageEdge: 3,
            roadWidthM,
            zone: RULESETS["พ.5"],
            zoneIsWhatIf: false,
            nearStation: false,
            buildingType,
            assumptions: a,
          });
          expect(e.status).toBe("ok");
          if (e.status !== "ok") return;
          for (const d of e.designs) {
            for (const n of [d.totalGfaM2, d.heightM, d.farUsed, d.parking.required])
              expect(Number.isFinite(n), d.typology).toBe(true);
            expect(d.totalGfaM2, d.typology).toBeLessThanOrEqual(d.gfaCapM2 + 1e-6);
            if (roadWidthM < 10) {
              expect(d.class, d.typology).toBe("low");
              expect(d.heightM, d.typology).toBeLessThan(HIGH_RISE_M);
              expect(d.totalGfaM2, d.typology).toBeLessThan(EXTRA_LARGE_M2);
            }
            if (d.feasible)
              expect(d.parking.provided, d.typology).toBeGreaterThanOrEqual(d.parking.required);
          }
        },
      ),
      { numRuns: 60 },
    );
  });
});
