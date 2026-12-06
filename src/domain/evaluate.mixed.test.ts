// Mixed use split (FR-031, data-model.md Assumptions.mixedSplit): the built floor area follows the
// retail / office / residential split, including its edges (0 % retail, 100 % one use).
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ASSUMPTIONS,
  RULESETS,
  evaluate,
  type Design,
  type EvaluationInput,
  type FloorUse,
  type Vec2,
} from "./index.ts";

const square = (side: number): Vec2[] => {
  const h = side / 2;
  return [
    [-h, -h],
    [h, -h],
    [h, h],
    [-h, h],
  ];
};

function mixed(side: number, split: [number, number, number]): Design[] {
  const [retail, office, residential] = split;
  const input: EvaluationInput = {
    plotLocal: square(side),
    frontageEdge: 3,
    roadWidthM: 30,
    zone: RULESETS["พ.5"],
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "mixed",
    assumptions: { ...DEFAULT_ASSUMPTIONS, mixedSplit: { retail, office, residential } },
  };
  const result = evaluate(input);
  if (result.status !== "ok") throw new Error(`expected ok, got ${JSON.stringify(result)}`);
  return result.designs;
}

const areaOf = (d: Design, use: FloorUse) =>
  d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);

describe("Mixed use split", () => {
  it("keeps about 60 % residential at 0/40/60 on a tight 28 m plot (no retail podium)", () => {
    for (const d of mixed(28, [0, 40, 60])) {
      const office = areaOf(d, "office");
      const residential = areaOf(d, "residential");
      expect(areaOf(d, "retail"), d.typology).toBe(0);
      expect(residential, d.typology).toBeGreaterThan(0);
      const share = residential / (office + residential);
      expect(share, `${d.typology} residential share`).toBeGreaterThan(0.5);
      expect(share, `${d.typology} residential share`).toBeLessThan(0.7);
    }
  });

  it("100/0/0 builds shops only and never blames missing offices (both plot sizes)", () => {
    for (const side of [28, 80]) {
      for (const d of mixed(side, [100, 0, 0])) {
        const label = `${String(side)} m ${d.typology}`;
        expect(areaOf(d, "retail"), label).toBeGreaterThan(0);
        expect(areaOf(d, "office"), label).toBe(0);
        expect(areaOf(d, "residential"), label).toBe(0);
        expect(d.failReason ?? "", label).not.toMatch(/No room is left/);
      }
    }
  });

  it("0/0/100 builds condo units only, feasible at 80 m", () => {
    for (const d of mixed(80, [0, 0, 100])) {
      expect(areaOf(d, "retail"), d.typology).toBe(0);
      expect(areaOf(d, "office"), d.typology).toBe(0);
      expect(d.feasible, d.typology).toBe(true);
      expect(d.units ?? 0, d.typology).toBeGreaterThan(600);
    }
  });

  it("builds about as much residential at 0/40/60 as at 1/40/59", () => {
    const zero = mixed(28, [0, 40, 60]);
    const one = mixed(28, [1, 40, 59]);
    zero.forEach((d, i) => {
      const other = one[i] as Design;
      expect(areaOf(d, "residential"), d.typology).toBeGreaterThan(
        0.8 * areaOf(other, "residential"),
      );
    });
  });
});
