// The full user input (data-model.md Scenario). Serialised into the share link in Story 8.
import type { ZoneCode } from "../rules/types.ts";
import type { LngLat } from "../types.ts";
import type { Assumptions } from "./assumptions.ts";

export type BuildingType =
  "office-retail" | "condo" | "hotel-retail" | "retail-leisure" | "mixed" | "recommend";

export type TypologyId = "slab" | "podium-tower" | "stepped";

/** "unset": no width yet, the field is empty and required (spec Edge Cases). */
export type RoadWidthSource = "preset" | "estimate" | "user" | "unset";

export interface Scenario {
  plot: readonly LngLat[];
  /** Edge i runs from corner i to corner i + 1. */
  frontageEdge: number;
  /** Right-of-way in whole metres; null blocks results. */
  roadWidthM: number | null;
  roadWidthSource: RoadWidthSource;
  zoneOverride: ZoneCode | null;
  nearStation: boolean;
  buildingType: BuildingType;
  /** Only the user's overrides; merged over DEFAULT_ASSUMPTIONS before evaluate(). */
  assumptions: Partial<Assumptions>;
  selectedDesign: TypologyId;
  showRemoved: boolean;
}

/** True when any part of the building is housing: decides 30 % vs 10 % land open space. */
export function hasResidential(type: BuildingType): boolean {
  // "recommend" can pick a condo, so the stricter residential figure applies (strictest wins).
  return type === "condo" || type === "mixed" || type === "recommend";
}
