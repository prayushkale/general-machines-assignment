// Design outputs (data-model.md §3 Floor, Design). Local metres, m², metres above ground.
import type { ChecklistItem } from "../checklist/checklist.ts";
import type { Envelope, EnvelopeClass } from "../geometry/envelope.ts";
import type { TypologyId } from "../scenario/scenario.ts";
import type { Vec2 } from "../types.ts";

export type FloorUse = "parking" | "retail" | "office" | "residential" | "hotel";

export interface Floor {
  /** 0 = ground floor; negative = basement. A level may hold two floors side by side: the last
   * podium parking floor (PK-90), last retail podium floor (PK-95), or last Mixed office floor
   * (PK-98) split with the use above it. */
  level: number;
  use: FloorUse;
  footprint: Vec2[][];
  areaM2: number;
  baseM: number;
  topM: number;
}

export interface ParkingSummary {
  required: number;
  provided: number;
  basementSpaces: number;
  podiumSpaces: number;
  /** Floor area of every parking floor, basements included (it counts as floor area). */
  areaM2: number;
  /** Basement parking levels. */
  levels: number;
  /** Above-ground parking floors. */
  podiumLevels: number;
  governs: "by-use" | "large-building";
  /** How `required` was reached (PK-89): BMA ข้อ 84 spaces per use, each rounded up (ข้อ 85). */
  byUse: { residential: number; hotel: number; retail: number; office: number };
  /** The retail and office floor area the per-m² rates read, m². */
  byUseM2: { retail: number; office: number };
  /** ข้อ 84(16) minimum, 1 space per 120 m² of all floor area; null when not a large building. */
  largeBuildingMin: number | null;
  /** Set only when the count has no fixed point (PK-83): each space added adds floor area that
   * needs more. `required` reads the floor area with the parking floors (ข้อ 5(62)); this is the
   * requirement with them left out. The checklist shows both readings as To settle. */
  unsettled?: { withoutParkingFloors: number };
}

export interface OpenSpaceSummary {
  /** Plot land with no building above ground over it. */
  m2: number;
  pctOfPlot: number;
  requiredM2: number;
  /** Plot land with nothing over or under it (basements included): natural ground. */
  permeableM2: number;
  permeableRequiredM2: number;
}

export interface Design {
  typology: TypologyId;
  /** The envelope class this design was sized against. */
  class: EnvelopeClass;
  envelope: Envelope;
  floors: Floor[];
  /** Defined as the sum of `floors[].areaM2` (SC-003). */
  totalGfaM2: number;
  /** The floor-area cap this design was sized against (FAR, MR 33 road cap, low-rise cap). */
  gfaCapM2: number;
  farUsed: number;
  heightM: number;
  floorsAbove: number;
  basementLevels: number;
  units?: number;
  rooms?: number;
  parking: ParkingSummary;
  openSpace: OpenSpaceSummary;
  feasible: boolean;
  /** Why the design does not work, when `feasible` is false (FR-036). */
  failReason?: string;
  /** A plain-English caveat about a design that still works, e.g. "Mostly retail on …". */
  note?: string;
  /** One verdict per applicable rule (FR-034). */
  checklist: ChecklistItem[];
}

/** A design before its checklist is attached (the solver's output, the checklist's input). */
export type Sized = Omit<Design, "checklist">;
