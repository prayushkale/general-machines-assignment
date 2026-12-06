// PK-55 (spec 002 § S1): an office-over-retail building is mostly office. The retail podium drops
// floors (min 1) until office floor area ≥ retail; when even one shop floor out-sizes the offices,
// the design says so in a plain note instead of hiding it.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { evaluate } from "../evaluate.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { DEFAULT_ASSUMPTIONS, type Assumptions } from "../scenario/assumptions.ts";
import type { Vec2 } from "../types.ts";
import { largestPodium } from "./solve.ts";
import type { Design, FloorUse, Sized } from "./types.ts";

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
const PLOTS = [
  { plot: SQUARE_80, edge: 3 },
  { plot: NARROW_40x50, edge: 0 },
  { plot: L_80, edge: 0 },
] as const;

function designs(
  plot: readonly Vec2[],
  edge: number,
  road: number,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): Design[] {
  const r = evaluate({
    plotLocal: plot,
    frontageEdge: edge,
    roadWidthM: road,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "office-retail",
    assumptions,
  });
  if (r.status !== "ok") throw new Error(`expected ok: ${JSON.stringify(r.issues)}`);
  return r.designs;
}

const area = (d: Design, use: FloorUse) =>
  d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);
const floorsOf = (d: Design, use: FloorUse) => d.floors.filter((f) => f.use === use).length;

/**
 * The two S1 rules: office ≥ retail, or one shop floor at most; a working design that is still
 * mostly shops says why in a note (a failing one already shows its fail reason).
 */
function holdsOfficeShare(d: Design): void {
  const office = area(d, "office");
  const retail = area(d, "retail");
  if (office >= retail - 1e-6) {
    expect(d.note).toBeUndefined();
    return;
  }
  expect(floorsOf(d, "retail")).toBeLessThanOrEqual(1);
  if (d.feasible) expect(d.note).toMatch(/^Mostly retail on an? [\d.,]+ m road: /);
  else expect(d.note).toBeUndefined();
}

describe("office over retail: office floor area ≥ retail (PK-55)", () => {
  it("the 80 m square on an 11 m road: Podium + tower is no longer mostly shops", () => {
    for (const d of designs(SQUARE_80, 3, 11)) holdsOfficeShare(d);
    const tower = designs(SQUARE_80, 3, 11).find((d) => d.typology === "podium-tower");
    // Before the fix: retail 9,248 m² vs office 2,256 m² (two full-plate shop floors).
    expect(tower && area(tower, "retail")).toBeLessThan(9248);
  });

  it("keeps the default podium where offices already out-size the shops", () => {
    const tower = designs(SQUARE_80, 3, 20).find((d) => d.typology === "podium-tower");
    expect(tower && floorsOf(tower, "retail")).toBe(DEFAULT_ASSUMPTIONS.podiumFloors);
    expect(tower?.note).toBeUndefined();
  });

  it("property: every plot, road 6–40 m, podium 0–6 floors and typology holds both rules", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PLOTS),
        fc.integer({ min: 12, max: 80 }).map((n) => n / 2),
        fc.integer({ min: 0, max: 6 }),
        ({ plot, edge }, road, podiumFloors) => {
          const a = { ...DEFAULT_ASSUMPTIONS, podiumFloors };
          for (const d of designs(plot, edge, road, a)) {
            holdsOfficeShare(d);
            expect(floorsOf(d, "retail")).toBeLessThanOrEqual(podiumFloors);
          }
        },
      ),
      { numRuns: 80 },
    );
  });

  it("names the floor-area cap when that, not the height, leaves the offices small", () => {
    const SQUARE_120: Vec2[] = [
      [0, 0],
      [120, 0],
      [120, 120],
      [0, 120],
    ];
    const notes = designs(SQUARE_120, 0, 12).flatMap((d) => (d.note ? [d.note] : []));
    expect(notes).toContain(
      "Mostly retail on a 12 m road: the floor-area cap leaves little room for offices.",
    );
  });
});

describe("largestPodium: drops only the floors it must (PK-55)", () => {
  /** A stand-in solver: `n` shop floors of 1,000 m² under a fixed 2,500 m² of offices. */
  const fake = (n: number) =>
    ({
      floors: [
        ...Array.from({ length: n }, () => ({ use: "retail", areaM2: 1000 })),
        { use: "office", areaM2: 2500 },
      ],
    }) as unknown as Sized;
  const shops = (d: Sized) => d.floors.filter((f) => f.use === "retail").length;

  it("keeps the podium when the offices already hold", () => {
    expect(shops(largestPodium(fake, 2, "office"))).toBe(2);
  });
  it("stops at the largest podium whose offices are at least as large", () => {
    expect(shops(largestPodium(fake, 6, "office"))).toBe(2);
  });
  it("stops at one floor when none holds, and never solves below it", () => {
    const tried: number[] = [];
    const big = (n: number) => {
      tried.push(n);
      return { floors: [{ use: "retail", areaM2: 9000 * n }] } as unknown as Sized;
    };
    expect(shops(largestPodium(big, 3, "office"))).toBe(1);
    expect(tried).toEqual([3, 2, 1]);
  });
});
