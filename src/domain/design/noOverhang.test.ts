// PK-95: every level above ground stands on the whole level below it, over the presets × roads
// 12/20/30 m × every building type. In Mixed designs the retail podium stops at the retail share,
// so its last floor can be much smaller than the plate; the floor above must not hang out over it.
import { describe, expect, it } from "vitest";
import { evaluate, type EvaluationInput } from "../evaluate.ts";
import { intersect, totalArea, union } from "../geometry/clip.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { DEFAULT_ASSUMPTIONS } from "../scenario/assumptions.ts";
import type { BuildingType } from "../scenario/scenario.ts";
import type { Vec2 } from "../types.ts";
import type { Design, Floor } from "./types.ts";

const TYPES: readonly BuildingType[] = [
  "office-retail",
  "condo",
  "hotel-retail",
  "retail-leisure",
  "mixed",
];
/** The three preset shapes in local metres (src/data/presets.json). */
interface Preset {
  name: string;
  plot: Vec2[];
  edge: number;
}
const RATCHADAMRI: Preset = {
  name: "Ratchadamri",
  plot: [
    [-40, -40],
    [40, -40],
    [40, 40],
    [-40, 40],
  ],
  edge: 3,
};
const PRESETS: readonly Preset[] = [
  RATCHADAMRI,
  {
    name: "narrow soi",
    plot: [
      [-20, -25],
      [20, -25],
      [20, 25],
      [-20, 25],
    ],
    edge: 0,
  },
  {
    name: "L-shaped",
    plot: [
      [0, 0],
      [80, 0],
      [80, 40],
      [40, 40],
      [40, 80],
      [0, 80],
    ],
    edge: 0,
  },
];
const ROADS = [12, 20, 30] as const;
const ALL_ROADS = [8, 10, 11, 12, 20, 30] as const;
const TOL_M2 = 0.01;
const M2_PER_SPACE = DEFAULT_ASSUMPTIONS.parkingM2PerSpace;

const TRIANGLE: Vec2[] = [
  [0, 0],
  [90, 0],
  [45, 80],
];
const PENTAGON: Vec2[] = [
  [0, 0],
  [75, 0],
  [82, 45],
  [60, 85],
  [-5, 70],
];
const square = (side: number): Vec2[] => [
  [0, 0],
  [side, 0],
  [side, side],
  [0, side],
];

/** Mixed: floor area for the building's uses (m², rounded down) before PK-95, per preset, road
 * and typology. */
const USES_BEFORE: Record<string, number> = {
  "Ratchadamri 12 slab": 17_594,
  "Ratchadamri 12 podium-tower": 17_602,
  "Ratchadamri 12 stepped": 17_631,
  "Ratchadamri 20 slab": 37_257,
  "Ratchadamri 20 podium-tower": 37_592,
  "Ratchadamri 20 stepped": 37_622,
  "Ratchadamri 30 slab": 37_488,
  "Ratchadamri 30 podium-tower": 37_592,
  "Ratchadamri 30 stepped": 37_622,
  "narrow soi 12 slab": 7_674,
  "narrow soi 12 podium-tower": 8_362,
  "narrow soi 12 stepped": 11_681,
  "narrow soi 20 slab": 9_510,
  "narrow soi 20 podium-tower": 9_838,
  "narrow soi 20 stepped": 11_217,
  "narrow soi 30 slab": 10_966,
  "narrow soi 30 podium-tower": 11_682,
  "narrow soi 30 stepped": 11_681,
  "L-shaped 12 slab": 15_797,
  "L-shaped 12 podium-tower": 17_573,
  "L-shaped 12 stepped": 17_573,
  "L-shaped 20 slab": 17_549,
  "L-shaped 20 podium-tower": 28_116,
  "L-shaped 20 stepped": 28_145,
  "L-shaped 30 slab": 22_977,
  "L-shaped 30 podium-tower": 28_116,
  "L-shaped 30 stepped": 28_145,
};

function solved(
  plot: Vec2[],
  edge: number,
  road: number,
  buildingType: BuildingType,
  assumptions = DEFAULT_ASSUMPTIONS,
) {
  const i: EvaluationInput = {
    plotLocal: plot,
    frontageEdge: edge,
    roadWidthM: road,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType,
    assumptions,
  };
  const r = evaluate(i);
  if (r.status !== "ok") throw new Error(`expected ok: ${JSON.stringify(r.issues)}`);
  return r.designs;
}

/** Check stacking invariants on a design: no overhang, disjoint split halves, within GFA cap. */
function expectCleanStack(d: Design, label: string) {
  expect(d.totalGfaM2, `${label} GFA cap`).toBeLessThanOrEqual(d.gfaCapM2 + 1e-6);
  const levels = byLevel(d);
  for (const [level, fs] of levels) {
    if (fs.length > 1) {
      for (let i = 0; i < fs.length; i++) {
        for (let j = i + 1; j < fs.length; j++) {
          const a = fs[i] as Floor;
          const b = fs[j] as Floor;
          expect(
            totalArea(intersect(a.footprint, b.footprint)),
            `${label} level ${String(level)} split overlap`,
          ).toBeLessThan(TOL_M2);
        }
      }
    }
    if (level < 0) continue;
    expect(overhangM2(d, level), `${label} level ${String(level)}`).toBeLessThan(TOL_M2);
  }
}

const usesM2 = (d: Design) => d.totalGfaM2 - d.parking.areaM2;
/** Every floor at a level, as one footprint. */
const levelFootprint = (fs: Floor[]) => union(fs.flatMap((f) => f.footprint));
function byLevel(d: Design): Map<number, Floor[]> {
  const m = new Map<number, Floor[]>();
  for (const f of d.floors) m.set(f.level, [...(m.get(f.level) ?? []), f]);
  return m;
}
/**
 * Area of the level above `level` that has nothing under it, m². Measured as the level above
 * less its part over this one: a floor wholly inside the one above would make `subtract` return
 * a ring with a hole, which `fromPaths` turns outward and counts as area.
 */
function overhangM2(d: Design, level: number): number {
  const levels = byLevel(d);
  const here = levels.get(level);
  const next = levels.get(level + 1);
  if (here === undefined || next === undefined) return 0;
  const above = levelFootprint(next);
  return totalArea(above) - totalArea(intersect(above, levelFootprint(here)));
}

describe("PK-95: nothing overhangs", () => {
  it.each(TYPES)("every level above ground stands on the whole level below it (%s)", (type) => {
    for (const p of PRESETS) {
      for (const road of ALL_ROADS) {
        for (const d of solved(p.plot, p.edge, road, type)) {
          expectCleanStack(d, `${p.name} ${String(road)} m ${d.typology}`);
        }
      }
    }
  });

  it("Ratchadamri, Mixed, 12 m road, Slab: the floor above the last shop floor stands on it", () => {
    // Before: level 2 (UI floor 3) was 841 m² of retail under a 1,339 m² parking floor (497 m² hanging).
    const slab = solved(RATCHADAMRI.plot, RATCHADAMRI.edge, 12, "mixed")[0];
    expect(slab.typology).toBe("slab");
    const levels = byLevel(slab);
    const lastRetail = Math.max(
      ...slab.floors.filter((f) => f.use === "retail" && f.level >= 0).map((f) => f.level),
    );
    expect(levels.get(lastRetail + 1)).toBeDefined();
    expect(overhangM2(slab, lastRetail)).toBeLessThan(TOL_M2);
  });

  it("non-orthogonal plots never invert a split hole or double-count floor area (C1)", () => {
    const cases: {
      name: string;
      plot: Vec2[];
      road: number;
      type: BuildingType;
      assumptions?: typeof DEFAULT_ASSUMPTIONS;
    }[] = [
      {
        name: "triangle 12 m mixed 80/10/10",
        plot: TRIANGLE,
        road: 12,
        type: "mixed",
        assumptions: {
          ...DEFAULT_ASSUMPTIONS,
          mixedSplit: { retail: 80, office: 10, residential: 10 },
        },
      },
      {
        name: "triangle 6 m mixed 1/49/50",
        plot: TRIANGLE,
        road: 6,
        type: "mixed",
        assumptions: {
          ...DEFAULT_ASSUMPTIONS,
          mixedSplit: { retail: 1, office: 49, residential: 50 },
        },
      },
      { name: "pentagon 20 m office-retail", plot: PENTAGON, road: 20, type: "office-retail" },
      { name: "pentagon 30 m office-retail", plot: PENTAGON, road: 30, type: "office-retail" },
    ];
    for (const c of cases) {
      for (const d of solved(c.plot, 0, c.road, c.type, c.assumptions ?? DEFAULT_ASSUMPTIONS)) {
        expectCleanStack(d, `${c.name} ${d.typology}`);
        // No checklist use-cap failure on a feasible design from double-counted split rings.
        if (d.feasible) {
          const capFails = d.checklist.filter(
            (row) =>
              (row.key === "floor-area" || row.key.startsWith("use-")) && row.verdict === "fail",
          );
          expect(capFails, `${c.name} ${d.typology} cap fails`).toEqual([]);
        }
      }
    }
  });

  it("large plots, single-use splits, deep podiums and custom f2f never overhang (C2, C3, I1)", () => {
    const cases: {
      name: string;
      plot: Vec2[];
      edge: number;
      road: number;
      type: BuildingType;
      assumptions: typeof DEFAULT_ASSUMPTIONS;
    }[] = [
      {
        name: "100x100 8 m mixed default",
        plot: square(100),
        edge: 0,
        road: 8,
        type: "mixed",
        assumptions: DEFAULT_ASSUMPTIONS,
      },
      {
        name: "150x150 10 m mixed default",
        plot: square(150),
        edge: 0,
        road: 10,
        type: "mixed",
        assumptions: DEFAULT_ASSUMPTIONS,
      },
      {
        name: "Ratchadamri 12 m mixed 100/0/0",
        plot: RATCHADAMRI.plot,
        edge: RATCHADAMRI.edge,
        road: 12,
        type: "mixed",
        assumptions: {
          ...DEFAULT_ASSUMPTIONS,
          mixedSplit: { retail: 100, office: 0, residential: 0 },
        },
      },
      {
        name: "Ratchadamri 10 m mixed 0/50/50",
        plot: RATCHADAMRI.plot,
        edge: RATCHADAMRI.edge,
        road: 10,
        type: "mixed",
        assumptions: {
          ...DEFAULT_ASSUMPTIONS,
          mixedSplit: { retail: 0, office: 50, residential: 50 },
        },
      },
      {
        name: "Ratchadamri 12 m retail-leisure 3-floor podium",
        plot: RATCHADAMRI.plot,
        edge: RATCHADAMRI.edge,
        road: 12,
        type: "retail-leisure",
        assumptions: { ...DEFAULT_ASSUMPTIONS, podiumFloors: 3 },
      },
      {
        name: "60x60 10 m mixed 20/5/75 custom f2f",
        plot: square(60),
        edge: 0,
        road: 10,
        type: "mixed",
        assumptions: {
          ...DEFAULT_ASSUMPTIONS,
          basementLevels: 0,
          mixedSplit: { retail: 20, office: 5, residential: 75 },
          f2f: { ...DEFAULT_ASSUMPTIONS.f2f, office: 8, residential: 2.5 },
        },
      },
    ];
    for (const c of cases) {
      for (const d of solved(c.plot, c.edge, c.road, c.type, c.assumptions)) {
        expectCleanStack(d, `${c.name} ${d.typology}`);
      }
    }
  });

  it("Mixed: floor area for the building's uses goes up or stays the same", () => {
    // The back of the last shop floor is now floor area for the first use above the podium. Where
    // the floor-area cap binds, the parking count can settle one space higher, so a design may
    // give up one space's area; over all of them the area goes up.
    let before = 0;
    let after = 0;
    for (const p of PRESETS) {
      for (const road of ROADS) {
        for (const d of solved(p.plot, p.edge, road, "mixed")) {
          const key = `${p.name} ${String(road)} ${d.typology}`;
          const was = USES_BEFORE[key] as number;
          expect(usesM2(d), key).toBeGreaterThanOrEqual(was - M2_PER_SPACE);
          before += was;
          after += usesM2(d);
        }
      }
    }
    expect(after).toBeGreaterThan(before);
  });

  it("the split level is shops at the front and the first use above at the back, side by side", () => {
    const slab = solved(RATCHADAMRI.plot, RATCHADAMRI.edge, 20, "mixed")[0];
    const lastRetail = Math.max(
      ...slab.floors.filter((f) => f.use === "retail").map((f) => f.level),
    );
    const level = byLevel(slab).get(lastRetail) ?? [];
    expect(level.map((f) => f.use).sort()).toEqual(["office", "retail"]);
    const [a, b] = level as [Floor, Floor];
    expect(totalArea(intersect(a.footprint, b.footprint))).toBeLessThan(TOL_M2);
    expect(a.baseM).toBe(b.baseM);
    expect(a.topM).toBe(b.topM);
    // Together they are the whole plate of the shop floor below.
    const below = levelFootprint(byLevel(slab).get(lastRetail - 1) ?? []);
    expect(Math.abs(totalArea(levelFootprint(level)) - totalArea(below))).toBeLessThan(TOL_M2);
  });
});
