// PK-55 (spec 002 § S1): an office-over-retail building is mostly office. The retail podium drops
// floors (min 1) until office floor area ≥ retail; when even one shop floor out-sizes the offices,
// the design says so in a plain note instead of hiding it.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { evaluate } from "../evaluate.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { DEFAULT_ASSUMPTIONS } from "../scenario/assumptions.ts";
import type { Vec2 } from "../types.ts";
import type { Design, FloorUse } from "./types.ts";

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

function designs(plot: readonly Vec2[], edge: number, road: number): Design[] {
  const r = evaluate({
    plotLocal: plot,
    frontageEdge: edge,
    roadWidthM: road,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "office-retail",
    assumptions: DEFAULT_ASSUMPTIONS,
  });
  if (r.status !== "ok") throw new Error(`expected ok: ${JSON.stringify(r.issues)}`);
  return r.designs;
}

const area = (d: Design, use: FloorUse) =>
  d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);
const floorsOf = (d: Design, use: FloorUse) => d.floors.filter((f) => f.use === use).length;

/** The two S1 rules: office ≥ retail, or one shop floor and a note saying why. */
function holdsOfficeShare(d: Design): void {
  const office = area(d, "office");
  const retail = area(d, "retail");
  if (office >= retail - 1e-6) {
    expect(d.note).toBeUndefined();
    return;
  }
  expect(floorsOf(d, "retail")).toBe(1);
  expect(d.note).toMatch(/^Mostly retail on an? [\d.]+ m road: /);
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

  it("property: every plot, every road 6–40 m, every typology holds both rules", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PLOTS),
        fc.integer({ min: 12, max: 80 }).map((n) => n / 2),
        ({ plot, edge }, road) => {
          for (const d of designs(plot, edge, road)) holdsOfficeShare(d);
        },
      ),
      { numRuns: 40 },
    );
  });
});
