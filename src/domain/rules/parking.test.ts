// T038: parking requirements, BMA ordinance 2544 ข้อ 84 (rates per use), ข้อ 84(16) (large
// building: at least 1 per 120 m²) and ข้อ 85 (add the uses; round each use's fraction up).
import { describe, expect, it } from "vitest";
import { hotelSpaces, requiredParking, type ParkingInput } from "./parking.ts";

const none: ParkingInput = {
  residentialUnits: 0,
  hotelRooms: 0,
  retailM2: 0,
  officeM2: 0,
  totalFloorAreaM2: 0,
  heightM: 0,
};

describe("ข้อ 84(2): hotel steps", () => {
  it.each([
    [0, 0],
    [1, 10],
    [30, 10],
    [31, 11],
    [35, 11],
    [36, 12],
    [100, 24],
    [101, 25],
    [110, 25],
    [111, 26],
    [200, 34],
  ])("%i rooms → %i spaces", (rooms, spaces) => {
    expect(hotelSpaces(rooms)).toBe(spaces);
  });
});

describe("ข้อ 84 rates per use", () => {
  it("condo: 1 space per unit (ข้อ 84(3))", () => {
    const r = requiredParking({ ...none, residentialUnits: 10, totalFloorAreaM2: 600 });
    expect(r.required).toBe(10);
    expect(r.byUse.residential).toBe(10);
    expect(r.governs).toBe("by-use");
  });

  it("retail: 1 per 20 m², a fraction rounds up (ข้อ 84(5), ข้อ 85)", () => {
    expect(requiredParking({ ...none, retailM2: 1_000, totalFloorAreaM2: 1_000 }).required).toBe(
      50,
    );
    expect(requiredParking({ ...none, retailM2: 1_001, totalFloorAreaM2: 1_001 }).required).toBe(
      51,
    );
  });

  it("office: 1 per 60 m², a fraction rounds up (ข้อ 84(6), ข้อ 85)", () => {
    expect(requiredParking({ ...none, officeM2: 1_200, totalFloorAreaM2: 1_200 }).required).toBe(
      20,
    );
    expect(requiredParking({ ...none, officeM2: 1_201, totalFloorAreaM2: 1_201 }).required).toBe(
      21,
    );
  });
});

describe("ข้อ 85: mixed uses add up, each use rounded up on its own", () => {
  it("retail 1,010 m² (50.5 → 51) + office 610 m² (10.2 → 11) = 62, not ceil(60.7) = 61", () => {
    const r = requiredParking({ ...none, retailM2: 1_010, officeM2: 610, totalFloorAreaM2: 1_620 });
    expect(r.byUse).toEqual({ residential: 0, hotel: 0, retail: 51, office: 11 });
    expect(r.required).toBe(62);
  });

  it("hotel 120 rooms (26) + retail 2,000 m² (100) = 126", () => {
    const r = requiredParking({
      ...none,
      hotelRooms: 120,
      retailM2: 2_000,
      totalFloorAreaM2: 8_400,
    });
    expect(r.required).toBe(126);
  });
});

describe("ข้อ 84(16): a large building (> 2,000 m²) needs at least 1 per 120 m²", () => {
  it("condo of 20 large units on 3,000 m²: 25 (per 120 m²) beats 20 (per unit)", () => {
    const r = requiredParking({ ...none, residentialUnits: 20, totalFloorAreaM2: 3_000 });
    expect(r.largeBuildingMin).toBe(25);
    expect(r.required).toBe(25);
    expect(r.governs).toBe("large-building");
  });

  it("the per-use sum wins when it is larger", () => {
    const r = requiredParking({ ...none, officeM2: 6_000, totalFloorAreaM2: 6_000 });
    expect(r.largeBuildingMin).toBe(50);
    expect(r.required).toBe(100);
    expect(r.governs).toBe("by-use");
  });

  it("does not apply at exactly 2,000 m² (the ordinance says more than 2,000)", () => {
    const r = requiredParking({ ...none, residentialUnits: 5, totalFloorAreaM2: 2_000 });
    expect(r.largeBuildingMin).toBeNull();
    expect(r.required).toBe(5);
  });

  it("rounds the 120 m² minimum up: 2,001 m² → 17", () => {
    const r = requiredParking({ ...none, totalFloorAreaM2: 2_001 });
    expect(r.largeBuildingMin).toBe(17);
  });
});

describe("ข้อ 5(101) second limb: ≥ 15 m tall and > 1,000 m² is also a large building", () => {
  it("15 m with 1,200 m² is large: 10 (per 120 m²) beats 4 condo units", () => {
    const r = requiredParking({
      ...none,
      residentialUnits: 4,
      totalFloorAreaM2: 1_200,
      heightM: 15,
    });
    expect(r.largeBuildingMin).toBe(10);
    expect(r.required).toBe(10);
    expect(r.governs).toBe("large-building");
  });

  it("14.9 m with 1,200 m² is not large", () => {
    const r = requiredParking({ ...none, totalFloorAreaM2: 1_200, heightM: 14.9 });
    expect(r.largeBuildingMin).toBeNull();
  });

  it("15 m with exactly 1,000 m² is not large (the ordinance says more than 1,000)", () => {
    const r = requiredParking({ ...none, totalFloorAreaM2: 1_000, heightM: 15 });
    expect(r.largeBuildingMin).toBeNull();
  });
});

describe("citations", () => {
  it("cites ข้อ 84 per use, ข้อ 84(16) and ข้อ 85", () => {
    const r = requiredParking({ ...none, residentialUnits: 1, totalFloorAreaM2: 50 });
    expect(r.citations.map((c) => c.clause)).toEqual(
      expect.arrayContaining([
        "ข้อ 84(2)",
        "ข้อ 84(3)",
        "ข้อ 84(5)",
        "ข้อ 84(6)",
        "ข้อ 84(16)",
        "ข้อ 85",
      ]),
    );
  });
});
