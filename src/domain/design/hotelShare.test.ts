// PK-56 (spec 002 § S2): a hotel over retail on a 12 m road showed 42 rooms. On a road under
// 18 m, MR 33 ข้อ 2 caps the floor area at 30,000 m², and parking counts as floor area
// (plan ข้อ 4). Two full-plate shop floors (9,248 m²) plus their parking (18,496 m²) used up the
// cap, leaving 2,256 m² of hotel: 42 rooms. The S1 rule now covers hotels too: the shop podium
// drops floors (min 1) until hotel floor area ≥ retail; a design still mostly shops says why.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { evaluate } from "../evaluate.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { DEFAULT_ASSUMPTIONS, type Assumptions } from "../scenario/assumptions.ts";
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
    buildingType: "hotel-retail",
    assumptions,
  });
  if (r.status !== "ok") throw new Error(`expected ok: ${JSON.stringify(r.issues)}`);
  return r.designs;
}

const area = (d: Design, use: FloorUse) =>
  d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);
const floorsOf = (d: Design, use: FloorUse) => d.floors.filter((f) => f.use === use).length;

/** Hotel ≥ retail, or one shop floor at most and a note saying why (working designs only). */
function holdsHotelShare(d: Design): void {
  if (area(d, "hotel") >= area(d, "retail") - 1e-6) {
    expect(d.note).toBeUndefined();
    return;
  }
  expect(floorsOf(d, "retail")).toBeLessThanOrEqual(1);
  if (d.feasible) expect(d.note).toMatch(/^Mostly retail on an? [\d.,]+ m road: /);
  else expect(d.note).toBeUndefined();
}

describe("hotel over retail on a 12 m road (PK-56)", () => {
  const byType = (road: number) =>
    Object.fromEntries(designs(SQUARE_80, 3, road).map((d) => [d.typology, d]));

  it("Podium + tower and Stepped are no longer 42-room hotels under a shop podium", () => {
    for (const typology of ["podium-tower", "stepped"]) {
      const d = byType(12)[typology] as Design;
      expect(d.feasible).toBe(true);
      // Before the fix: retail 9,248 m², hotel 2,256 m², 42 rooms.
      expect(area(d, "hotel")).toBeGreaterThanOrEqual(area(d, "retail"));
      expect(d.rooms).toBeGreaterThan(42);
      // Still inside the MR 33 ข้อ 2 road cap: roads under 18 m allow at most 30,000 m².
      expect(d.totalGfaM2).toBeLessThanOrEqual(30_000 + 1e-6);
    }
  });

  it("every 12 m design holds the hotel share", () => {
    for (const d of designs(SQUARE_80, 3, 12)) holdsHotelShare(d);
  });

  it("keeps the default podium on a wide road, where the hotel already out-sizes the shops", () => {
    const d = byType(30)["podium-tower"] as Design;
    expect(floorsOf(d, "retail")).toBe(DEFAULT_ASSUMPTIONS.podiumFloors);
    // PK-75: 690 → 730; the last podium parking floor is trimmed to the spaces it needs (606 →
    // 535 provided), which frees about 2,100 m² of the floor-area cap for hotel rooms.
    expect(d.rooms).toBe(730);
    expect(d.note).toBeUndefined();
  });

  it("on an 11 m road the plan's road test caps the hotel at exactly 80 rooms, and says so", () => {
    // Plan ข้อ 22 para 2(8): more than 80 rooms needs a 12 m road; 80 itself is allowed.
    for (const d of designs(SQUARE_80, 3, 11)) {
      expect(d.feasible).toBe(true);
      expect(d.rooms).toBe(80);
    }
    const note = (t: string) => byType(11)[t]?.note;
    // The slab's hotel out-sizes its shops; the other two keep one shop floor and say why.
    expect(note("slab")).toBeUndefined();
    for (const t of ["podium-tower", "stepped"])
      expect(note(t)).toBe("Mostly retail on an 11 m road: over 80 hotel rooms needs a 12 m road.");
  });

  it("property: every plot, road 6–40 m, podium 0–6 floors and typology holds the hotel share", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...PLOTS),
        fc.integer({ min: 12, max: 80 }).map((n) => n / 2),
        fc.integer({ min: 0, max: 6 }),
        ({ plot, edge }, road, podiumFloors) => {
          const a = { ...DEFAULT_ASSUMPTIONS, podiumFloors };
          for (const d of designs(plot, edge, road, a)) {
            holdsHotelShare(d);
            expect(floorsOf(d, "retail")).toBeLessThanOrEqual(podiumFloors);
          }
        },
      ),
      { numRuns: 80 },
    );
  });
});
