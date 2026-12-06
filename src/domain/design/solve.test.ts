// T039: contract guarantees G3, G4, G5 (contracts/domain-api.md) over the three preset shapes ×
// five building types, plus random star- and L-shaped plots; and the Story 3 acceptance examples.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { lPlot, starPlot } from "../../../tests/fixtures/randomPlots.ts";
import { evaluate, type EvaluationInput } from "../evaluate.ts";
import { subtract, totalArea } from "../geometry/clip.ts";
import { signedArea } from "../geometry/polygon.ts";
import { insetPerEdge } from "../geometry/setback.ts";
import { heightAt } from "../geometry/skyPlane.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { DEFAULT_ASSUMPTIONS, type Assumptions } from "../scenario/assumptions.ts";
import type { BuildingType } from "../scenario/scenario.ts";
import type { Vec2 } from "../types.ts";
import type { Design } from "./types.ts";

const TYPES: readonly BuildingType[] = [
  "office-retail",
  "condo",
  "hotel-retail",
  "retail-leisure",
  "mixed",
];

/** The three preset shapes in local metres (src/data/presets.json), with their road widths. */
const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];
const NARROW_40x50: Vec2[] = [
  [-20, -25],
  [20, -25],
  [20, 25],
  [-20, 25],
];
const L_80: Vec2[] = [
  [0, 0],
  [80, 0],
  [80, 40],
  [40, 40],
  [40, 80],
  [0, 80],
];
const PRESETS: readonly { name: string; plot: Vec2[]; edge: number; road: number }[] = [
  { name: "Ratchadamri", plot: SQUARE_80, edge: 3, road: 30 },
  { name: "narrow soi", plot: NARROW_40x50, edge: 0, road: 8 },
  { name: "L-shaped", plot: L_80, edge: 0, road: 20 },
];

function input(
  plot: readonly Vec2[],
  edge: number,
  road: number,
  buildingType: BuildingType,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): EvaluationInput {
  return {
    plotLocal: plot,
    frontageEdge: edge,
    roadWidthM: road,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType,
    assumptions,
  };
}

function solved(i: EvaluationInput) {
  const r = evaluate(i);
  if (r.status !== "ok") throw new Error(`expected ok: ${JSON.stringify(r.issues)}`);
  return r;
}

/** Area of `rings` outside `container`, m² (≈ 0 when contained). */
const outside = (rings: readonly (readonly Vec2[])[], container: readonly (readonly Vec2[])[]) =>
  totalArea(subtract(rings, container));

const TOL_M2 = 0.01;
const TOL_M = 1e-6;

/** G3: total floor area is the sum of the floors, and each floor's area is its footprint's. */
function checkG3(d: Design) {
  const sum = d.floors.reduce((s, f) => s + f.areaM2, 0);
  expect(Math.abs(sum - d.totalGfaM2)).toBeLessThanOrEqual(1);
  for (const f of d.floors) expect(Math.abs(totalArea(f.footprint) - f.areaM2)).toBeLessThan(0.01);
}

/** G4: a feasible design fits its envelope and meets open space and parking minimums. */
function checkG4(d: Design, ccw: readonly Vec2[], plotAreaM2: number) {
  if (!d.feasible) {
    expect(d.failReason).toBeTruthy();
    return;
  }
  const inset = d.envelope.insetPolygon;
  const sixM = insetPerEdge(
    ccw,
    ccw.map(() => 6),
  );
  for (const f of d.floors) {
    if (f.level < 0) {
      // Basements: inside the MR 33 6 m inset (AC4).
      expect(outside(f.footprint, sixM)).toBeLessThan(TOL_M2);
      continue;
    }
    expect(outside(f.footprint, inset)).toBeLessThan(TOL_M2);
    for (const ring of f.footprint) {
      for (const v of ring)
        expect(f.topM).toBeLessThanOrEqual(heightAt(d.envelope.plane, v) + TOL_M);
    }
    if (d.envelope.flatCapM !== undefined) expect(f.topM).toBeLessThan(d.envelope.flatCapM);
  }
  expect(d.openSpace.m2).toBeGreaterThanOrEqual(d.openSpace.requiredM2 - TOL_M2);
  expect(d.openSpace.permeableM2).toBeGreaterThanOrEqual(d.openSpace.permeableRequiredM2 - TOL_M2);
  expect(d.parking.provided).toBeGreaterThanOrEqual(d.parking.required);
  expect(d.totalGfaM2).toBeLessThanOrEqual(PA5.far * plotAreaM2 + TOL_M2);
  expect(d.totalGfaM2).toBeLessThanOrEqual(d.gfaCapM2 + TOL_M2);
  expect(d.floorsAbove).toBeGreaterThan(0);
}

/** G5: ≥ 23 m or ≥ 10,000 m² ⇒ sized against the 6 m inset (the high class). */
function checkG5(d: Design, ccw: readonly Vec2[]) {
  if (!d.feasible) return;
  if (d.heightM >= 23 || d.totalGfaM2 >= 10_000) {
    expect(d.class).toBe("high");
    expect(d.envelope.setbacksM.every((s) => s === 6)).toBe(true);
    const sixM = insetPerEdge(
      ccw,
      ccw.map(() => 6),
    );
    for (const f of d.floors) expect(outside(f.footprint, sixM)).toBeLessThan(TOL_M2);
  }
}

function checkAll(i: EvaluationInput) {
  const r = solved(i);
  expect(r.designs.map((d) => d.typology)).toEqual(["slab", "podium-tower", "stepped"]);
  for (const d of r.designs) {
    checkG3(d);
    checkG4(d, r.plot.ccwLocal, r.plot.areaM2);
    checkG5(d, r.plot.ccwLocal);
  }
}

describe("G3, G4, G5 over the presets × five building types", () => {
  for (const p of PRESETS) {
    it.each(TYPES)(`${p.name} (W = ${String(p.road)}) as %s`, (type) => {
      checkAll(input(p.plot, p.edge, p.road, type));
    });
  }
});

describe("G3, G4, G5 over random plots (SC-003, SC-004)", () => {
  const road = fc.constantFrom(6, 8, 10, 12, 16, 20, 30);
  const type = fc.constantFrom(...TYPES);

  it("star-shaped plots", () => {
    fc.assert(
      fc.property(starPlot, fc.nat(), road, type, (plot, e, w, t) => {
        checkAll(input(plot, e % plot.length, w, t));
      }),
      { numRuns: 15 },
    );
  });

  it("L-shaped plots", () => {
    fc.assert(
      fc.property(lPlot, fc.nat(), road, type, (plot, e, w, t) => {
        checkAll(input(plot, e % plot.length, w, t));
      }),
      { numRuns: 15 },
    );
  });
});

describe("Story 3 acceptance examples", () => {
  const ratchadamri = solved(input(SQUARE_80, 3, 30, "hotel-retail"));

  it("AC1: three designs on the Ratchadamri preset, each with its figures", () => {
    expect(ratchadamri.designs).toHaveLength(3);
    for (const d of ratchadamri.designs) {
      expect(d.feasible).toBe(true);
      expect(d.floorsAbove).toBeGreaterThan(0);
      expect(d.heightM).toBeGreaterThan(0);
      expect(d.rooms).toBeGreaterThan(0);
      expect(d.farUsed).toBeCloseTo(d.totalGfaM2 / 6_400, 6);
      expect(d.openSpace.pctOfPlot).toBeCloseTo((100 * d.openSpace.m2) / 6_400, 6);
      expect(d.parking.levels).toBe(d.basementLevels);
    }
  });

  it("AC1: hotel-retail stacks retail at the bottom and hotel above", () => {
    const d = ratchadamri.designs[1];
    const above = d.floors.filter((f) => f.level >= 0 && f.use !== "parking");
    expect(above[0]?.use).toBe("retail");
    expect(above.at(-1)?.use).toBe("hotel");
  });

  it("AC1: the podium + tower uses most of the 64,000 m² cap on the benchmark", () => {
    const best = Math.max(...ratchadamri.designs.map((d) => d.totalGfaM2));
    expect(best).toBeGreaterThan(0.75 * 64_000);
    expect(best).toBeLessThanOrEqual(64_000);
  });

  it("AC4: parking fills the basements first, then podium floors that count toward height", () => {
    for (const d of ratchadamri.designs) {
      if (d.parking.podiumSpaces > 0)
        expect(d.basementLevels).toBe(DEFAULT_ASSUMPTIONS.basementLevels);
    }
    const noBasement = solved(
      input(SQUARE_80, 3, 30, "office-retail", { ...DEFAULT_ASSUMPTIONS, basementLevels: 0 }),
    );
    for (const d of noBasement.designs) {
      expect(d.basementLevels).toBe(0);
      const parkingAbove = d.floors.filter((f) => f.use === "parking" && f.level >= 0);
      expect(parkingAbove.length).toBeGreaterThan(0);
      expect(d.parking.podiumSpaces).toBeGreaterThan(0);
      expect(d.heightM).toBe(Math.max(...d.floors.map((f) => f.topM)));
    }
  });

  it("R8: parking settles near the requirement instead of overshooting", () => {
    for (const type of TYPES) {
      for (const d of solved(input(SQUARE_80, 3, 30, type)).designs) {
        // Parking floors are whole floors: giving one back to a use frees its spaces and adds that
        // floor's own requirement (retail: 1 per 20 m² vs 30 m² per space), so allow 2.5 floors.
        const perFloor =
          d.floors.filter((f) => f.use === "parking").reduce((m, f) => Math.max(m, f.areaM2), 0) /
          30;
        expect(d.parking.provided - d.parking.required).toBeLessThanOrEqual(2.5 * perFloor);
      }
    }
  });

  it("R8: a basement level only as large as its spaces need, so the low-rise cap goes to uses", () => {
    const r = solved(input(SQUARE_80, 3, 8, "hotel-retail"));
    for (const d of r.designs) {
      const basement = d.floors.filter((f) => f.level < 0).reduce((s, f) => s + f.areaM2, 0);
      // A full level keeps a few m² that do not make a whole space: one space of slack per level.
      expect(basement).toBeLessThanOrEqual((d.parking.required + 1 + d.basementLevels) * 30);
    }
    const slab = r.designs[0];
    expect(slab.floorsAbove).toBeGreaterThan(1);
    expect(slab.rooms).toBeGreaterThan(0);
  });

  it("a design whose primary use gets no floors fails with that reason (hotel with no rooms)", () => {
    const r = solved(input(SQUARE_80, 3, 8, "hotel-retail"));
    for (const d of r.designs) {
      if (!d.floors.some((f) => f.use === "hotel")) {
        expect(d.feasible).toBe(false);
        expect(d.failReason).toMatch(/hotel/i);
      }
    }
  });

  it("AC5 (G2 low-rise): with an 8 m road no design is ≥ 23 m or ≥ 10,000 m²", () => {
    const r = solved(input(SQUARE_80, 3, 8, "hotel-retail"));
    for (const d of r.designs) {
      expect(d.class).toBe("low");
      expect(d.heightM).toBeLessThan(23);
      expect(d.totalGfaM2).toBeLessThan(10_000);
    }
  });

  it("AC6: a typology that cannot fit is listed as failing with its reason", () => {
    const tiny: Vec2[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ];
    const r = solved(input(tiny, 0, 30, "hotel-retail"));
    expect(r.designs).toHaveLength(3);
    for (const d of r.designs) {
      expect(d.feasible).toBe(false);
      expect(d.failReason).toMatch(/\w/);
    }
  });

  it("use-in-zone cap: an 11 m road keeps the hotel at ≤ 80 rooms (plan ข้อ 22 para 2(8))", () => {
    const r = solved(input(SQUARE_80, 3, 11, "hotel-retail"));
    for (const d of r.designs) expect(d.rooms ?? 0).toBeLessThanOrEqual(80);
  });

  it("units come from efficiency and the unit size", () => {
    const r = solved(input(SQUARE_80, 3, 30, "condo"));
    for (const d of r.designs) {
      const res = d.floors.filter((f) => f.use === "residential").reduce((s, f) => s + f.areaM2, 0);
      expect(d.units).toBe(
        Math.floor((res * DEFAULT_ASSUMPTIONS.efficiency) / DEFAULT_ASSUMPTIONS.condoUnitM2),
      );
    }
  });

  it("is deterministic and invariant to corner order (G7)", () => {
    const a = solved(input(SQUARE_80, 3, 30, "mixed"));
    const reversed = [...SQUARE_80].reverse();
    // Reversing p0…p3 turns edge 3 into edge 4 − 2 − 3 = −1 ≡ 3.
    const b = solved(input(reversed, 3, 30, "mixed"));
    expect(b.designs.map((d) => Math.round(d.totalGfaM2))).toEqual(
      a.designs.map((d) => Math.round(d.totalGfaM2)),
    );
    expect(signedArea(SQUARE_80)).toBeGreaterThan(0);
  });
});
