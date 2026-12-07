// PK-98: in Mixed designs, offices must not overshoot their share by a whole floor or more, and
// a partial office floor must not push out a shorter condo floor under a height cap.
import { describe, expect, it } from "vitest";
import { evaluate, type EvaluationInput } from "../evaluate.ts";
import { intersect, totalArea, union } from "../geometry/clip.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { DEFAULT_ASSUMPTIONS, type Assumptions } from "../scenario/assumptions.ts";
import type { Vec2 } from "../types.ts";
import type { Design, Floor, FloorUse } from "./types.ts";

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
const NARROW_SOI: Preset = {
  name: "narrow soi",
  plot: [
    [-20, -25],
    [20, -25],
    [20, 25],
    [-20, 25],
  ],
  edge: 0,
};
const L_SHAPED: Preset = {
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
};
const PRESETS: readonly Preset[] = [RATCHADAMRI, NARROW_SOI, L_SHAPED];
const ROADS = [8, 12, 20, 30] as const;
const TOL_M2 = 0.01;
const M2_PER_SPACE = DEFAULT_ASSUMPTIONS.parkingM2PerSpace;

/** Mixed: floor area for the building's uses (m², rounded down) before PK-98, per preset, road
 * and typology. */
const USES_BEFORE: Record<string, number> = {
  "Ratchadamri 8 slab": 5_858,
  "Ratchadamri 8 podium-tower": 5_858,
  "Ratchadamri 8 stepped": 5_858,
  "Ratchadamri 12 slab": 17_594,
  "Ratchadamri 12 podium-tower": 17_602,
  "Ratchadamri 12 stepped": 17_631,
  "Ratchadamri 20 slab": 37_788,
  "Ratchadamri 20 podium-tower": 37_592,
  "Ratchadamri 20 stepped": 37_592,
  "Ratchadamri 30 slab": 37_488,
  "Ratchadamri 30 podium-tower": 37_592,
  "Ratchadamri 30 stepped": 37_592,
  "narrow soi 8 slab": 3_111,
  "narrow soi 8 podium-tower": 4_335,
  "narrow soi 8 stepped": 5_840,
  "narrow soi 12 slab": 7_889,
  "narrow soi 12 podium-tower": 9_044,
  "narrow soi 12 stepped": 11_681,
  "narrow soi 20 slab": 9_520,
  "narrow soi 20 podium-tower": 10_279,
  "narrow soi 20 stepped": 11_681,
  "narrow soi 30 slab": 11_429,
  "narrow soi 30 podium-tower": 11_681,
  "narrow soi 30 stepped": 11_681,
  "L-shaped 8 slab": 5_835,
  "L-shaped 8 podium-tower": 5_835,
  "L-shaped 8 stepped": 5_834,
  "L-shaped 12 slab": 15_819,
  "L-shaped 12 podium-tower": 17_573,
  "L-shaped 12 stepped": 17_573,
  "L-shaped 20 slab": 18_049,
  "L-shaped 20 podium-tower": 28_115,
  "L-shaped 20 stepped": 28_145,
  "L-shaped 30 slab": 22_999,
  "L-shaped 30 podium-tower": 28_116,
  "L-shaped 30 stepped": 28_145,
};

function solved(plot: Vec2[], edge: number, road: number, assumptions = DEFAULT_ASSUMPTIONS) {
  const input: EvaluationInput = {
    plotLocal: plot,
    frontageEdge: edge,
    roadWidthM: road,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "mixed",
    assumptions,
  };
  const r = evaluate(input);
  if (r.status !== "ok") throw new Error(`expected ok: ${JSON.stringify(r.issues)}`);
  return r.designs;
}

const usesM2 = (d: Design) => d.totalGfaM2 - d.parking.areaM2;
const areaOf = (d: Design, use: FloorUse) =>
  d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);
function byLevel(d: Design): Map<number, Floor[]> {
  const m = new Map<number, Floor[]>();
  for (const f of d.floors) m.set(f.level, [...(m.get(f.level) ?? []), f]);
  return m;
}
const levelFootprint = (fs: Floor[]) => union(fs.flatMap((f) => f.footprint));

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
          expect(a.baseM, `${label} level ${String(level)} baseM`).toBe(b.baseM);
          expect(a.topM, `${label} level ${String(level)} topM`).toBe(b.topM);
        }
      }
    }
    if (level < 0) continue;
    const next = levels.get(level + 1);
    if (next !== undefined) {
      const above = levelFootprint(next);
      const overhang = totalArea(above) - totalArea(intersect(above, levelFootprint(fs)));
      expect(overhang, `${label} level ${String(level)} overhang`).toBeLessThan(TOL_M2);
    }
  }
}

describe("PK-98: Mixed office floor share and low-rise condo preservation", () => {
  it("narrow soi on its 8 m road, Mixed Slab, builds at least 3,517 m² of uses again", () => {
    const slab = solved(NARROW_SOI.plot, NARROW_SOI.edge, 8)[0];
    expect(slab.typology).toBe("slab");
    expect(slab.feasible).toBe(true);
    expect(usesM2(slab)).toBeGreaterThanOrEqual(3_517);
    expect(areaOf(slab, "residential")).toBeGreaterThan(1_500);
    expectCleanStack(slab, "narrow soi 8 m slab");
  });

  it("over the presets and roads 8/12/20/30 m, Mixed office area stays within its share plus less than one floor", () => {
    const share = DEFAULT_ASSUMPTIONS.mixedSplit.office / 100;
    for (const p of PRESETS) {
      for (const road of ROADS) {
        for (const d of solved(p.plot, p.edge, road)) {
          const label = `${p.name} ${String(road)} m ${d.typology}`;
          const office = areaOf(d, "office");
          const uses = usesM2(d);
          const offFloors = d.floors.filter((f) => f.use === "office");
          const lastOff = offFloors.at(-1);
          expect(lastOff, `${label} has office`).toBeDefined();
          expect(office - share * uses, `${label} office overshoot`).toBeLessThan(
            (lastOff as Floor).areaM2,
          );
          expectCleanStack(d, label);
        }
      }
    }
  });

  it("no Mixed design builds less floor area for uses than before (within one parking space) and total uses rise", () => {
    let before = 0;
    let after = 0;
    for (const p of PRESETS) {
      for (const road of ROADS) {
        for (const d of solved(p.plot, p.edge, road)) {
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

  it("splits the last office floor with residential side by side when height does not cost a floor", () => {
    // Ratchadamri 12 m Stepped previously put 64 % into offices (11,273 m²) and 16 % into condo.
    const stepped = solved(RATCHADAMRI.plot, RATCHADAMRI.edge, 12)[2];
    expect(stepped.typology).toBe("stepped");
    const levels = byLevel(stepped);
    const splitLevels = [...levels.entries()].filter(
      ([, fs]) => fs.some((f) => f.use === "office") && fs.some((f) => f.use === "residential"),
    );
    expect(splitLevels.length).toBe(1);
    const [lvl, fs] = splitLevels[0] as [number, Floor[]];
    expect(fs.length).toBe(2);
    expectCleanStack(stepped, `Ratchadamri 12 m stepped split L${String(lvl)}`);
    const share = areaOf(stepped, "office") / usesM2(stepped);
    expect(share).toBeGreaterThan(0.39);
    expect(share).toBeLessThan(0.41);
  });

  it("L-shaped 8 m Stepped no longer gives 80 % to offices with zero condo", () => {
    const stepped = solved(L_SHAPED.plot, L_SHAPED.edge, 8)[2];
    expect(stepped.typology).toBe("stepped");
    expect(stepped.feasible).toBe(true);
    expect(areaOf(stepped, "residential")).toBeGreaterThan(2_000);
    expect(stepped.units ?? 0).toBeGreaterThan(0);
    expect(areaOf(stepped, "office") / usesM2(stepped)).toBeLessThan(0.42);
    expectCleanStack(stepped, "L-shaped 8 m stepped");
  });

  it("handles custom splits, office caps on 10–11 m roads, and custom f2f without overhangs or cap breaches", () => {
    const cases: { name: string; plot: Vec2[]; edge: number; road: number; a: Assumptions }[] = [
      {
        name: "Ratchadamri 10 m default (office cap)",
        plot: RATCHADAMRI.plot,
        edge: RATCHADAMRI.edge,
        road: 10,
        a: DEFAULT_ASSUMPTIONS,
      },
      {
        name: "Ratchadamri 11 m default (office cap)",
        plot: RATCHADAMRI.plot,
        edge: RATCHADAMRI.edge,
        road: 11,
        a: DEFAULT_ASSUMPTIONS,
      },
      {
        name: "narrow soi 8 m 20/80/0 (no condo)",
        plot: NARROW_SOI.plot,
        edge: NARROW_SOI.edge,
        road: 8,
        a: { ...DEFAULT_ASSUMPTIONS, mixedSplit: { retail: 20, office: 80, residential: 0 } },
      },
      {
        name: "narrow soi 8 m 0/100/0 (office only)",
        plot: NARROW_SOI.plot,
        edge: NARROW_SOI.edge,
        road: 8,
        a: { ...DEFAULT_ASSUMPTIONS, mixedSplit: { retail: 0, office: 100, residential: 0 } },
      },
      {
        name: "narrow soi 8 m 20/1/79 (tiny office share)",
        plot: NARROW_SOI.plot,
        edge: NARROW_SOI.edge,
        road: 8,
        a: { ...DEFAULT_ASSUMPTIONS, mixedSplit: { retail: 20, office: 1, residential: 79 } },
      },
      {
        name: "narrow soi 12 m custom f2f (office < residential)",
        plot: NARROW_SOI.plot,
        edge: NARROW_SOI.edge,
        road: 12,
        a: {
          ...DEFAULT_ASSUMPTIONS,
          f2f: { ...DEFAULT_ASSUMPTIONS.f2f, office: 3.0, residential: 4.5 },
        },
      },
    ];
    for (const c of cases) {
      for (const d of solved(c.plot, c.edge, c.road, c.a)) {
        expectCleanStack(d, `${c.name} ${d.typology}`);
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

  it("does not dump a whole unsplit floor when remaining share lands in [30, 30.25) m² (review I1)", () => {
    const plot: Vec2[] = [
      [0, 0],
      [93.594, 0],
      [93.594, 80],
      [0, 80],
    ];
    const a: Assumptions = {
      ...DEFAULT_ASSUMPTIONS,
      mixedSplit: { retail: 0, office: 40, residential: 60 },
    };
    const slab = solved(plot, 0, 12, a)[0];
    expect(slab.typology).toBe("slab");
    // Before I1 fix: office jumped from 7,981 m² (40.0 %) to 9,541 m² (47.8 %).
    expect(areaOf(slab, "office") / usesM2(slab)).toBeLessThan(0.41);
    expectCleanStack(slab, "I1 boundary 93.594x80 slab");
  });

  it("height lookahead also triggers when a ข้อ 22 office road cap makes the last office floor partial (review I2)", () => {
    const plot: Vec2[] = [
      [0, 0],
      [100, 0],
      [100, 40],
      [0, 40],
    ];
    const a: Assumptions = {
      ...DEFAULT_ASSUMPTIONS,
      mixedSplit: { retail: 10, office: 70, residential: 20 },
    };
    const slab = solved(plot, 0, 11, a)[0];
    expect(slab.typology).toBe("slab");
    expect(slab.feasible).toBe(true);
    // Office hits the 10,000 m² road cap (< 70 % target): skipping the partial 4.0 m office floor
    // fits an extra 3.2 m condo floor under the 50 m height plane (18,400 m² vs ~16,800 m²).
    expect(usesM2(slab)).toBeGreaterThan(18_000);
    expect(areaOf(slab, "residential")).toBeGreaterThan(6_500);
    expectCleanStack(slab, "I2 office-cap height lookahead");
  });

  it("inverted f2f (office shorter than residential) does not revert to a FAR-sized podium or overshoot office (review I3)", () => {
    const a: Assumptions = {
      ...DEFAULT_ASSUMPTIONS,
      f2f: { ...DEFAULT_ASSUMPTIONS.f2f, office: 2.5, residential: 5.0 },
    };
    const slab = solved(RATCHADAMRI.plot, RATCHADAMRI.edge, 20, a)[0];
    expect(slab.typology).toBe("slab");
    const uses = usesM2(slab);
    const office = areaOf(slab, "office");
    const lastOff = slab.floors.filter((f) => f.use === "office").at(-1) as Floor;
    // Before I3 fix: retail reverted to 37.7 % and office overshot by +1,606 m² (> full 1,339 m² plate).
    expect(areaOf(slab, "retail") / uses).toBeLessThan(0.25);
    expect(office - 0.4 * uses).toBeLessThan(lastOff.areaM2);
    expectCleanStack(slab, "I3 inverted f2f Ratchadamri 20 m slab");
  });
});
