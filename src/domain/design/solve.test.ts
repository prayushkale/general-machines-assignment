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
import { requiredParking } from "../rules/parking.ts";
import { buildChecklist } from "../checklist/checklist.ts";
import { settleParking } from "./solve.ts";
import type { Design, Floor } from "./types.ts";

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

/** Parking recounted from the design's own floors, not the solver's figures (review T3). The
 * large-building minimum reads the total floor area, parking floors included (PK-83). */
function checkParking(d: Design, a: Assumptions) {
  const areaOf = (use: Floor["use"]) =>
    d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);
  const req = requiredParking({
    residentialUnits: d.units ?? 0,
    hotelRooms: d.rooms ?? 0,
    retailM2: areaOf("retail"),
    officeM2: areaOf("office"),
    totalFloorAreaM2: d.totalGfaM2,
    heightM: d.heightM,
  });
  expect(d.parking.required).toBe(req.required);
  const placeable = d.floors
    .filter((f) => f.use === "parking")
    .reduce((n, f) => n + Math.floor(f.areaM2 / a.parkingM2PerSpace + 1e-9), 0);
  expect(d.parking.provided).toBeLessThanOrEqual(placeable);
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
    checkParking(d, i.assumptions);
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
  // Fixed seed: CI checks the same 30 plots every run, and a failure replays exactly (review T1).
  const SEED = 20_261_205;
  const road = fc.constantFrom(6, 8, 10, 12, 16, 20, 30);
  const type = fc.constantFrom(...TYPES);

  it("star-shaped plots", () => {
    fc.assert(
      fc.property(starPlot, fc.nat(), road, type, (plot, e, w, t) => {
        checkAll(input(plot, e % plot.length, w, t));
      }),
      { numRuns: 15, seed: SEED },
    );
  });

  it("L-shaped plots", () => {
    fc.assert(
      fc.property(lPlot, fc.nat(), road, type, (plot, e, w, t) => {
        checkAll(input(plot, e % plot.length, w, t));
      }),
      { numRuns: 15, seed: SEED },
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
        // A parking floor under a larger floor above stays whole (PK-75): giving one back to a use
        // frees its spaces and adds that floor's own requirement (retail: 1 per 20 m² vs 30 m² per
        // space), so allow 2.5 floors.
        const perFloor =
          d.floors.filter((f) => f.use === "parking").reduce((m, f) => Math.max(m, f.areaM2), 0) /
          30;
        expect(d.parking.provided - d.parking.required).toBeLessThanOrEqual(2.5 * perFloor);
      }
    }
  });

  it("PK-75: the floor above a podium parking floor stands on it (review: no floating tower)", () => {
    const SQUARE_60: Vec2[] = [
      [0, 0],
      [60, 0],
      [60, 60],
      [0, 60],
    ];
    // Roads of 6–8 m reach the floor-area budget at the trimmed floor (review: 60 m square, hotel).
    for (const { name, plot, edge } of [
      ...PRESETS,
      { name: "60 m square", plot: SQUARE_60, edge: 0 },
    ]) {
      for (const road of [6, 8, 12, 20, 30]) {
        for (const type of TYPES) {
          for (const d of solved(input(plot, edge, road, type)).designs) {
            // A split level is parking and a use side by side (PK-90): compare whole levels.
            const level = (l: number) =>
              d.floors.filter((f) => f.level === l).flatMap((f) => f.footprint);
            for (const f of d.floors) {
              const next = level(f.level + 1);
              if (f.use !== "parking" || f.level < 0 || next.length === 0) continue;
              const where = `${name} ${String(road)} m ${type} ${d.typology} level ${String(f.level)}`;
              expect(outside(next, level(f.level)), where).toBeLessThan(TOL_M2);
            }
          }
        }
      }
    }
  });

  it("PK-75: the last podium parking floor is only as large as its spaces or the floor above need", () => {
    for (const type of TYPES) {
      for (const d of solved(input(SQUARE_80, 3, 30, type)).designs) {
        if (d.parking.podiumLevels === 0) continue;
        const above = d.floors.filter((f) => f.level >= 0);
        const i = above.findLastIndex((f) => f.use === "parking");
        const [top, next] = [above[i] as Floor, above[i + 1] as Floor];
        const below = above
          .slice(0, i)
          .filter((f) => f.use === "parking")
          .reduce((n, f) => n + Math.floor(f.areaM2 / 30), 0);
        const spacesOnTop = d.parking.podiumSpaces - below;
        if (outside(top.footprint, next.footprint) < TOL_M2) continue; // the floor above needs it all
        // Its plate's rounding keeps under one space of area; the rest is spaces it needs.
        expect(top.areaM2, `${type} ${d.typology}`).toBeLessThan((spacesOnTop + 1) * 30);
        // Spaces settle at the requirement (it can step down by a space or two as parking takes
        // floor area from the uses), not a whole plate over it.
        expect(d.parking.provided - d.parking.required).toBeLessThanOrEqual(2);
      }
    }
  });

  it("PK-75: Ratchadamri hotel over retail, Podium + tower: trimmed parking goes to hotel rooms", () => {
    // Before: 606 spaces provided vs 531 required, 45,792 m² of uses, 690 rooms.
    const d = ratchadamri.designs[1];
    expect(d.parking.podiumLevels).toBeGreaterThan(0);
    expect(d.parking.provided - d.parking.required).toBeLessThanOrEqual(2);
    expect(d.totalGfaM2 - d.parking.areaM2).toBeGreaterThan(45_792);
    expect(d.rooms).toBeGreaterThan(690);
    // The trimmed plate stays inside the podium ring (the full-plate ground-floor shops).
    const shops = d.floors.find((f) => f.level === 0) as Floor;
    expect(shops.use).toBe("retail");
    for (const f of d.floors.filter((x) => x.use === "parking" && x.level >= 0))
      expect(outside(f.footprint, shops.footprint)).toBeLessThan(TOL_M2);
  });

  it("PK-83: Ratchadamri option A (Slab) needs at least 534 spaces: 1 per 120 m² of total floor area", () => {
    // Before: 423 required from the floor area without the parking floors, 440 provided.
    const slab = ratchadamri.designs[0];
    expect(slab.parking.required).toBeGreaterThanOrEqual(534);
    expect(slab.parking.required).toBe(Math.ceil(slab.totalGfaM2 / 120 - 1e-9));
    expect(slab.parking.governs).toBe("large-building");
    if (slab.feasible) expect(slab.parking.provided).toBeGreaterThanOrEqual(slab.parking.required);
    for (const d of ratchadamri.designs)
      expect(d.parking.required).toBeGreaterThanOrEqual(Math.ceil(d.totalGfaM2 / 120 - 1e-9));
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

describe("Mixed split sized from what the plot can hold (review I5)", () => {
  it("narrow soi, Mixed: no design gives up on offices while most of the cap is unused", () => {
    const r = solved(input(NARROW_40x50, 0, 8, "mixed"));
    for (const d of r.designs) {
      const starved = !d.feasible && /offices/.test(d.failReason ?? "");
      expect(starved, `${d.typology}: ${d.failReason ?? ""} at ${String(d.totalGfaM2)} m²`).toBe(
        false,
      );
    }
  });

  it("retail stays within its share of what was built (± one plate's rounding)", () => {
    const r = solved(input(SQUARE_80, 3, 30, "mixed"));
    for (const d of r.designs.filter((x) => x.feasible)) {
      const retail = d.floors.filter((f) => f.use === "retail").reduce((s, f) => s + f.areaM2, 0);
      const uses = d.floors.filter((f) => f.use !== "parking").reduce((s, f) => s + f.areaM2, 0);
      expect(retail / uses, d.typology).toBeLessThanOrEqual(
        DEFAULT_ASSUMPTIONS.mixedSplit.retail / 100 + 0.02,
      );
    }
  });
});

describe("road and use caps, end to end through the solver (review T2, T3)", () => {
  const useOf = (d: Design, use: Floor["use"]) =>
    d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);
  const at = (road: number, type: BuildingType, nearStation = false) => ({
    ...input(SQUARE_80, 3, road, type),
    nearStation,
  });

  it("MR 33 ข้อ 4: a road under 18 m caps floor area at 30,000 m²; 18 m lifts it", () => {
    for (const d of solved(at(16, "office-retail")).designs)
      expect(d.totalGfaM2, d.typology).toBeLessThanOrEqual(30_000 + TOL_M2);
    const wide = solved(at(18, "office-retail")).designs;
    expect(Math.max(...wide.map((d) => d.totalGfaM2))).toBeGreaterThan(30_000);
  });

  it("plan ข้อ 22: retail stops at 10,000 m² on a road under 16 m; 16 m or a station lifts it", () => {
    const narrow = solved(at(13, "retail-leisure")).designs;
    for (const d of narrow)
      expect(useOf(d, "retail"), d.typology).toBeLessThanOrEqual(10_000 + TOL_M2);
    expect(Math.max(...narrow.map((d) => useOf(d, "retail")))).toBeCloseTo(10_000, 0);
    for (const lifted of [at(16, "retail-leisure"), at(13, "retail-leisure", true)])
      expect(Math.max(...solved(lifted).designs.map((d) => useOf(d, "retail")))).toBeGreaterThan(
        10_000,
      );
  });

  it("plan ข้อ 22: office stops at 10,000 m² on a road under 12 m; 12 m or a station lifts it", () => {
    const narrow = solved(at(11, "office-retail")).designs;
    for (const d of narrow)
      expect(useOf(d, "office"), d.typology).toBeLessThanOrEqual(10_000 + TOL_M2);
    for (const lifted of [at(12, "office-retail"), at(11, "office-retail", true)])
      expect(Math.max(...solved(lifted).designs.map((d) => useOf(d, "office")))).toBeGreaterThan(
        10_000,
      );
  });
});

describe("AC6: the parking failure names both counts (review T4)", () => {
  // PK-55: was a 50 m square, which now fits once its shop podium drops to one floor.
  // PK-75: was office + retail, which now fits once its last parking floor is trimmed to the
  // spaces it needs (a full plate overran the low-rise floor-area cap).
  it("60 m square on an 8 m road, retail + leisure: needs more spaces than fit", () => {
    const SQUARE_60: Vec2[] = [
      [0, 0],
      [60, 0],
      [60, 60],
      [0, 60],
    ];
    const d = solved(input(SQUARE_60, 0, 8, "retail-leisure")).designs.find(
      (x) => x.typology === "podium-tower",
    );
    const m = /^Needs (\d+) parking spaces, but only (\d+) fit\.$/.exec(d?.failReason ?? "");
    expect(d?.feasible).toBe(false);
    expect(m, d?.failReason).not.toBeNull();
    expect(Number(m?.[1])).toBe(d?.parking.required);
    expect(Number(m?.[2])).toBe(d?.parking.provided);
    expect(Number(m?.[1])).toBeGreaterThan(Number(m?.[2]));
  });
});

describe("PK-83: the parking count settles when parking floors count as floor area", () => {
  /** A fake build: `n` spaces placed (up to `room`), each taking `m2` of floor area on top of
   * `uses` m²; required = max(by-use, total ÷ 120). */
  const fake =
    (uses: number, byUse: number, m2: number, room = Infinity) =>
    (n: number) => {
      const placed = Math.min(n, room);
      const required = Math.max(byUse, Math.ceil((uses + placed * m2) / 120));
      return { n, placed, required, short: placed < n };
    };
  type Fake = ReturnType<ReturnType<typeof fake>>;
  const slack = (b: Fake) => b.placed - b.required;
  const settle = (f: (n: number) => Fake) =>
    settleParking(
      f,
      (b) => b.placed,
      (b) => b.required,
      (b) => b.short,
    );

  it("climbs past the no-parking requirement to the smallest count that covers itself", () => {
    // 60,000 m² of uses → 500; 500 spaces × 30 m² add 15,000 m² → 625; the fixed point is 667.
    const { best, settled } = settle(fake(60_000, 0, 30));
    expect(settled).toBe(true);
    expect(best.required).toBe(667);
    expect(best.placed).toBeGreaterThanOrEqual(best.required);
    // Smallest: one space fewer does not cover its own requirement.
    const below = fake(60_000, 0, 30)(best.n - 1);
    expect(slack(below)).toBeLessThan(0);
  });

  it("stops as a plain shortfall when the plot cannot hold even the no-parking requirement", () => {
    const { best, settled } = settle(fake(60_000, 0, 30, 450));
    expect(settled).toBe(true);
    expect(best.placed).toBeLessThan(best.required);
  });

  it("is still chasing (not settled) when room runs out while the requirement keeps rising", () => {
    // 500 fits, but 500 spaces need 625, and 625 would need 657: the room (550) runs out first.
    const { best, settled } = settle(fake(60_000, 0, 30, 550));
    expect(settled).toBe(false);
    expect(best.placed).toBeLessThan(best.required);
  });

  it("a requirement that has stopped rising and does not fit is a plain shortfall", () => {
    /** The floor-area cap binds: total floor area is 64,000 m² whatever the parking (534). */
    const capped = (n: number) => {
      const placed = Math.min(n, 500);
      return { n, placed, required: n === 0 ? 423 : 534, short: placed < n };
    };
    const { best, settled } = settleParking(
      capped,
      (b) => b.placed,
      (b) => b.required,
      (b) => b.short,
    );
    expect(settled).toBe(true);
    expect(best.required).toBe(534);
    expect(best.placed).toBe(500);
  });

  it("climbs past a whole parking floor that places more spaces than asked (review: PK-83 C1)", () => {
    // Whole floors of 36 spaces (1,800 m² at 50 m²): asking for 285 places 288 and requires 289,
    // and every count up to 288 builds the same floor. 336 spaces (10 floors) work.
    const floors = (n: number) => {
      const levels = Math.ceil(n / 36);
      return {
        n,
        placed: levels * 36,
        required: Math.ceil((20_259 + levels * 1_800) / 120 - 1e-9),
        short: false,
      };
    };
    const { best, settled } = settleParking(
      floors,
      (b) => b.placed,
      (b) => b.required,
      (b) => b.short,
    );
    expect(settled).toBe(true);
    expect(best.placed).toBeGreaterThanOrEqual(best.required);
    expect(floors(best.n - 1).placed - floors(best.n - 1).required).toBeLessThan(0);
  });

  it("a slab whose whole parking floor places extra spaces keeps its high-rise design (review C1)", () => {
    // 90 × 55 m on an 18 m road, 20 m² a space: the climb used to creep up one space a round
    // past a whole podium floor, give up after 32 rounds and fall back to a 9,999 m² low-rise.
    const rect: Vec2[] = [
      [0, 0],
      [90, 0],
      [90, 55],
      [0, 55],
    ];
    const a = { ...DEFAULT_ASSUMPTIONS, parkingM2PerSpace: 20 };
    const slab = solved(input(rect, 0, 18, "hotel-retail", a)).designs[0];
    expect(slab.class).toBe("high");
    expect(slab.feasible).toBe(true);
    expect(slab.parking.unsettled).toBeUndefined();
    expect(slab.totalGfaM2).toBeGreaterThan(40_000);
  });

  it("converges at the largest space size the inputs allow (50 m²)", () => {
    const { best, settled } = settle(fake(60_000, 0, 50));
    expect(settled).toBe(true);
    expect(slack(best)).toBeGreaterThanOrEqual(0);
    expect(slack(fake(60_000, 0, 50)(best.n - 1))).toBeLessThan(0);
  });

  it("reports no fixed point when every space adds more floor area than it covers", () => {
    // 130 m² per space > 120 m² per required space: the requirement outruns the count.
    const { best, settled } = settle(fake(60_000, 0, 130));
    expect(settled).toBe(false);
    expect(best.placed).toBeLessThan(best.required);
  });

  it("an unsettled design fails and its parking row is To settle with both readings", () => {
    const d = solved(input(SQUARE_80, 3, 30, "hotel-retail")).designs[0];
    const unsettled: Design = {
      ...d,
      feasible: false,
      failReason: "Parking does not settle.",
      parking: { ...d.parking, unsettled: { withoutParkingFloors: 423 } },
    };
    const ctx = {
      plotAreaM2: 6_400,
      roadWidthM: 30,
      frontageLengthM: 80,
      zone: PA5,
      nearStation: false,
    };
    const row = buildChecklist(unsettled, ctx).find((r) => r.key === "parking");
    expect(row?.verdict).toBe("to-settle");
    expect(row?.readings?.[0]).toContain(`needs ${d.parking.required.toLocaleString("en-US")}`);
    expect(row?.readings?.[1]).toContain("needs 423");
    // Not a silent pass: the design still carries a Fail row.
    expect(buildChecklist(unsettled, ctx).some((r) => r.verdict === "fail")).toBe(true);
  });
});
