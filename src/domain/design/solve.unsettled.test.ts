// PK-83: a parking count with no fixed point, end to end through the real solver. In-range
// assumptions (20–50 m² a space) cannot reach it: each space adds at most 50/120 of a required
// space. So this file lifts the assumption limits (mocked `assumptionIssues`) and gives every
// space 150 m², more than the 120 m² that requires one more, on a plot where the height limit
// (not the floor-area cap) stops the building, so its floor area grows with its parking.
import { describe, expect, it, vi } from "vitest";
import { buildChecklist } from "../checklist/checklist.ts";
import { evaluate } from "../evaluate.ts";
import { PA5 } from "../rules/data/pa5.ts";
import { requiredParking } from "../rules/parking.ts";
import { DEFAULT_ASSUMPTIONS } from "../scenario/assumptions.ts";
import type { Vec2 } from "../types.ts";

vi.mock("../scenario/assumptions.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../scenario/assumptions.ts")>()),
  assumptionIssues: () => [],
}));

const NARROW_40x50: Vec2[] = [
  [-20, -25],
  [20, -25],
  [20, 25],
  [-20, 25],
];

describe("PK-83: a parking count that chases its own floor area", () => {
  const r = evaluate({
    plotLocal: NARROW_40x50,
    frontageEdge: 0,
    roadWidthM: 10,
    zone: PA5,
    zoneIsWhatIf: false,
    nearStation: false,
    buildingType: "hotel-retail",
    assumptions: { ...DEFAULT_ASSUMPTIONS, parkingM2PerSpace: 150 },
  });
  if (r.status !== "ok") throw new Error("expected ok");
  const unsettled = r.designs.filter((d) => d.parking.unsettled !== undefined);

  it("fails the design instead of passing it, and says why", () => {
    const stepped = r.designs[2];
    expect(stepped.parking.unsettled).toBeDefined();
    expect(stepped.failReason).toMatch(/^Parking does not settle/);
    expect(unsettled.length).toBeGreaterThan(0);
    for (const d of unsettled) {
      // Never a pass; an earlier reason (no room for the hotel) may be the one it gives.
      expect(d.feasible).toBe(false);
      expect(d.parking.provided).toBeLessThan(d.parking.required);
    }
  });

  it("keeps the other reading: the requirement with the parking floors left out, which is met", () => {
    for (const d of unsettled) {
      const areaOf = (use: string) =>
        d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);
      const without = requiredParking({
        residentialUnits: d.units ?? 0,
        hotelRooms: d.rooms ?? 0,
        retailM2: areaOf("retail"),
        officeM2: areaOf("office"),
        totalFloorAreaM2: d.totalGfaM2 - areaOf("parking"),
        heightM: d.heightM,
      }).required;
      expect(d.parking.unsettled?.withoutParkingFloors).toBe(without);
      expect(d.parking.provided).toBeGreaterThanOrEqual(without);
    }
  });

  it("its Parking row is To settle with both readings, next to a Fail row", () => {
    for (const d of unsettled) {
      const row = d.checklist.find((x) => x.key === "parking");
      expect(row?.verdict).toBe("to-settle");
      expect(row?.readings?.[0]).toContain(`needs ${d.parking.required.toLocaleString("en-US")}`);
      expect(row?.readings?.[1]).toContain(
        `needs ${(d.parking.unsettled?.withoutParkingFloors ?? NaN).toLocaleString("en-US")}`,
      );
      expect(d.checklist.some((x) => x.verdict === "fail")).toBe(true);
    }
  });

  it("the checklist it was built with is the one buildChecklist gives", () => {
    const d = unsettled[0];
    if (!d) return;
    const ctx = {
      plotAreaM2: 6_400,
      roadWidthM: 30,
      frontageLengthM: 80,
      zone: PA5,
      nearStation: false,
    };
    expect(buildChecklist(d, ctx).find((x) => x.key === "parking")?.verdict).toBe("to-settle");
  });
});
