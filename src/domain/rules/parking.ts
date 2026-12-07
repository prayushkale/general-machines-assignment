// Parking requirements (FR-016): BMA ordinance 2544 ข้อ 84 rates per use, ข้อ 85 (add the uses,
// round each use's fraction up to a whole space) and ข้อ 84(16) (a large building, ข้อ 5(101):
// over 2,000 m², or ≥ 15 m tall and over 1,000 m², needs at least 1 space per 120 m², whichever
// total is greater).
import { CITES } from "./data/citations.ts";
import type { Citation } from "./types.ts";

export interface ParkingInput {
  residentialUnits: number;
  hotelRooms: number;
  /** Gross floor area of each use, m². */
  retailM2: number;
  officeM2: number;
  /** Floor area the ข้อ 84(16) large-building test reads: "พื้นที่อาคาร", every floor people
   * use (ข้อ 5(62)), parking floors included (PK-83). */
  totalFloorAreaM2: number;
  /** Height from ground to roof deck, m (ข้อ 5(101)'s ≥ 15 m limb). */
  heightM: number;
}

export interface ParkingRequirement {
  required: number;
  byUse: { residential: number; hotel: number; retail: number; office: number };
  /** ข้อ 84(16) minimum; null when the building is not large (ข้อ 5(101)). */
  largeBuildingMin: number | null;
  governs: "by-use" | "large-building";
  citations: readonly Citation[];
}

/** BMA ข้อ 5(101): a large building has more than 2,000 m² of floor area, or is at least 15 m
 * tall with more than 1,000 m². */
const LARGE_BUILDING_M2 = 2_000;
const LARGE_TALL_M = 15;
const LARGE_TALL_M2 = 1_000;
/** m² of floor area per required space: ข้อ 84(16) large building, ข้อ 84(5) retail, office. */
export const LARGE_M2_PER_SPACE = 120;
export const RETAIL_M2_PER_SPACE = 20;
export const OFFICE_M2_PER_SPACE = 60;

/** Round up, ignoring float noise just above a whole number (ข้อ 85). */
const ceilSpaces = (x: number) => Math.ceil(x - 1e-9);

/** ข้อ 84(2): 10 for the first 30 rooms, 1 per 5 rooms to 100, then 1 per 10. */
export function hotelSpaces(rooms: number): number {
  if (rooms <= 0) return 0;
  const upTo100 = 10 + ceilSpaces(Math.max(0, Math.min(rooms, 100) - 30) / 5);
  return upTo100 + ceilSpaces(Math.max(0, rooms - 100) / 10);
}

const CITATIONS: readonly Citation[] = [
  CITES.bmaParkingHotel,
  CITES.bmaParkingCondo,
  CITES.bmaParkingRetail,
  CITES.bmaParkingOffice,
  CITES.bmaParkingLarge,
  CITES.bmaParkingMixed,
];

export function requiredParking(input: ParkingInput): ParkingRequirement {
  const byUse = {
    residential: Math.max(0, input.residentialUnits),
    hotel: hotelSpaces(input.hotelRooms),
    retail: ceilSpaces(Math.max(0, input.retailM2) / RETAIL_M2_PER_SPACE),
    office: ceilSpaces(Math.max(0, input.officeM2) / OFFICE_M2_PER_SPACE),
  };
  const sum = byUse.residential + byUse.hotel + byUse.retail + byUse.office;
  const isLarge =
    input.totalFloorAreaM2 > LARGE_BUILDING_M2 ||
    (input.heightM >= LARGE_TALL_M - 1e-9 && input.totalFloorAreaM2 > LARGE_TALL_M2);
  const largeBuildingMin = isLarge ? ceilSpaces(input.totalFloorAreaM2 / LARGE_M2_PER_SPACE) : null;
  const large = largeBuildingMin ?? 0;
  return {
    required: Math.max(sum, large),
    byUse,
    largeBuildingMin,
    governs: large > sum ? "large-building" : "by-use",
    citations: CITATIONS,
  };
}
