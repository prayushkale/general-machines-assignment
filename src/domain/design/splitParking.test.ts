// PK-90: in Slab and Stepped designs the floor above the last podium parking floor usually takes
// the whole plate, so the PK-75 trim (grow the floor above until it holds the spaces) leaves that
// parking floor whole and parking overshoots. The floor is split instead: parking holds the spaces
// it needs and the rest of the plate goes to the building's use, at the same level.
import { describe, expect, it } from "vitest";
import { evaluate, type EvaluationInput } from "../evaluate.ts";
import { intersect, subtract, totalArea, union } from "../geometry/clip.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { DEFAULT_ASSUMPTIONS } from "../scenario/assumptions.ts";
import type { BuildingType } from "../scenario/scenario.ts";
import type { Vec2 } from "../types.ts";
import type { Design, Floor } from "./types.ts";

const SQUARE_80: Vec2[] = [
  [-40, -40],
  [40, -40],
  [40, 40],
  [-40, 40],
];
const TYPES: readonly BuildingType[] = [
  "office-retail",
  "condo",
  "hotel-retail",
  "retail-leisure",
  "mixed",
];
const TOL_M2 = 0.01;
const M2_PER_SPACE = DEFAULT_ASSUMPTIONS.parkingM2PerSpace;

function solved(buildingType: BuildingType, road = 30, plot = SQUARE_80, edge = 3) {
  const i: EvaluationInput = {
    plotLocal: plot,
    frontageEdge: edge,
    roadWidthM: road,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType,
    assumptions: DEFAULT_ASSUMPTIONS,
  };
  const r = evaluate(i);
  if (r.status !== "ok") throw new Error(`expected ok: ${JSON.stringify(r.issues)}`);
  return r.designs;
}

const outside = (rings: Vec2[][], container: Vec2[][]) => totalArea(subtract(rings, container));
const usesM2 = (d: Design) => d.totalGfaM2 - d.parking.areaM2;
/** Every floor at a level, as one footprint. */
const levelFootprint = (fs: Floor[]) => union(fs.flatMap((f) => f.footprint));
function byLevel(d: Design): Map<number, Floor[]> {
  const m = new Map<number, Floor[]>();
  for (const f of d.floors) m.set(f.level, [...(m.get(f.level) ?? []), f]);
  return m;
}

describe("PK-90: the last podium parking floor is split, not left whole", () => {
  const hotel = solved("hotel-retail");

  it("Ratchadamri hotel over retail, Slab: parking settles at the requirement", () => {
    // Before: 572 spaces provided vs 534 required, 46,720 m² of uses, 825 rooms.
    const slab = hotel[0];
    expect(slab.typology).toBe("slab");
    expect(slab.feasible).toBe(true);
    expect(slab.parking.podiumLevels).toBeGreaterThan(0);
    expect(slab.parking.provided - slab.parking.required).toBeLessThanOrEqual(2);
    expect(usesM2(slab)).toBeGreaterThan(46_720);
    expect(slab.rooms).toBeGreaterThan(825);
  });

  it.each(TYPES)(
    "every Slab and Stepped design with podium parking settles within 2 spaces (%s)",
    (type) => {
      for (const d of solved(type)) {
        if (d.typology === "podium-tower" || d.parking.podiumLevels === 0) continue;
        expect(
          d.parking.provided - d.parking.required,
          `${type} ${d.typology}`,
        ).toBeLessThanOrEqual(2);
      }
    },
  );

  it("the split level is part parking, part the use above, side by side and the same height", () => {
    const slab = hotel[0];
    const top = Math.max(...slab.floors.filter((f) => f.use === "parking").map((f) => f.level));
    const level = byLevel(slab).get(top) ?? [];
    expect(level.map((f) => f.use).sort()).toEqual(["hotel", "parking"]);
    const [a, b] = level as [Floor, Floor];
    expect(totalArea(intersect(a.footprint, b.footprint))).toBeLessThan(TOL_M2);
    expect(a.baseM).toBe(b.baseM);
    expect(a.topM).toBe(b.topM);
    const parking = level.find((f) => f.use === "parking") as Floor;
    // Parking holds its spaces and less than one more.
    const below = slab.floors
      .filter((f) => f.use === "parking" && f.level !== top)
      .reduce((n, f) => n + Math.floor(f.areaM2 / M2_PER_SPACE), 0);
    const spacesOnTop = slab.parking.provided - below;
    expect(parking.areaM2).toBeLessThan((spacesOnTop + 1) * M2_PER_SPACE);
  });

  it("nothing overhangs: the level above a parking level stands on the whole of it", () => {
    for (const type of TYPES) {
      for (const road of [12, 20, 30]) {
        for (const d of solved(type, road)) {
          const levels = byLevel(d);
          for (const [level, fs] of levels) {
            const next = levels.get(level + 1);
            if (level < 0 || next === undefined || !fs.some((f) => f.use === "parking")) continue;
            const where = `${type} ${String(road)} m ${d.typology} level ${String(level)}`;
            expect(outside(levelFootprint(next), levelFootprint(fs)), where).toBeLessThan(TOL_M2);
          }
        }
      }
    }
  });

  it("counts a split level once in the floors above ground", () => {
    for (const d of hotel) {
      const levels = new Set(d.floors.filter((f) => f.level >= 0).map((f) => f.level));
      expect(d.floorsAbove).toBe(levels.size);
      // Levels run 0, 1, 2, … with no gaps.
      expect(Math.max(...levels)).toBe(levels.size - 1);
    }
  });
});
