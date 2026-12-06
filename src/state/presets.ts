// Preset plots (FR-002, contracts/site-data.md presets.json), bundled into the JS.
import type { BuildingType, LngLat, ZoneCode } from "../domain/index.ts";
import raw from "../data/presets.json";

export interface Preset {
  id: string;
  label: string;
  roadName: string;
  plot: readonly LngLat[];
  frontageEdge: number;
  roadWidthM: number;
  roadWidthNote: string;
  buildingType: BuildingType;
  zone: ZoneCode;
}

// The JSON is authored in this repo and type-checked here; site data from outside is
// validated at runtime instead (Story 5).
export const PRESETS: readonly Preset[] = raw as unknown as Preset[];
