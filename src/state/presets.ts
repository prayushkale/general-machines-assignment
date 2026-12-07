// Preset plots (FR-002, contracts/site-data.md presets.json), bundled into the JS.
import { RULESETS, type BuildingType, type LngLat, type ZoneCode } from "../domain/index.ts";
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
  /** Whole plot inside a 500 m station buffer: the answer drawn plots get from the station data
   * (FR-008). src/data/presets.test.ts checks it against that data (PK-85). */
  nearStation: boolean;
  /** Which station, for people reading presets.json. */
  stationNote: string;
}

// A Record, so adding a BuildingType without listing it here fails the typecheck.
const BUILDING_TYPES: Record<BuildingType, true> = {
  "office-retail": true,
  condo: true,
  "hotel-retail": true,
  "retail-leisure": true,
  mixed: true,
  recommend: true,
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isText = (v: unknown): v is string => typeof v === "string";
const isLngLat = (v: unknown): v is LngLat =>
  Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n));

/**
 * Check presets.json at load. A bad preset would otherwise crash at startup or leave the
 * previous plot's limits on screen, so it throws an error naming the preset instead.
 */
export function parsePresets(data: unknown): Preset[] {
  if (!Array.isArray(data)) throw new Error("presets.json must be a list of presets");
  return data.map((p: unknown, i) => {
    const id = isObject(p) && isText(p["id"]) ? p["id"] : `#${String(i)}`;
    const fail = (why: string) => new Error(`presets.json: preset "${id}" ${why}`);
    if (!isObject(p)) throw fail("is not an object");
    const {
      label,
      roadName,
      plot,
      frontageEdge,
      roadWidthM,
      roadWidthNote,
      buildingType,
      zone,
      nearStation,
      stationNote,
    } = p;
    if (!isText(label) || !isText(roadName) || !isText(roadWidthNote) || !isText(stationNote)) {
      throw fail("needs text label, roadName, roadWidthNote and stationNote");
    }
    if (typeof nearStation !== "boolean") throw fail("needs a true/false nearStation");
    if (!Array.isArray(plot) || plot.length < 3 || !plot.every(isLngLat)) {
      throw fail("needs at least 3 [lng, lat] corners");
    }
    if (typeof frontageEdge !== "number" || !Number.isInteger(frontageEdge)) {
      throw fail("needs a whole-number frontageEdge");
    }
    if (frontageEdge < 0 || frontageEdge >= plot.length) {
      throw fail(
        `has frontageEdge ${String(frontageEdge)} outside its ${String(plot.length)} edges`,
      );
    }
    if (typeof roadWidthM !== "number" || !Number.isFinite(roadWidthM) || roadWidthM <= 0) {
      throw fail("needs a positive roadWidthM");
    }
    if (!isText(buildingType) || !Object.hasOwn(BUILDING_TYPES, buildingType)) {
      throw fail(`has unknown buildingType "${String(buildingType)}"`);
    }
    if (!isText(zone) || !Object.hasOwn(RULESETS, zone)) {
      throw fail(`has unknown zone "${String(zone)}"`);
    }
    return {
      id,
      label,
      roadName,
      plot,
      frontageEdge,
      roadWidthM,
      roadWidthNote,
      buildingType: buildingType as BuildingType,
      zone: zone as ZoneCode,
      nearStation,
      stationNote,
    };
  });
}

export const PRESETS: readonly Preset[] = parsePresets(raw);
/** The one example plot, offered when there is no plot yet (PK-57). */
export const EXAMPLE_PRESET_ID = "ratchadamri";
export const EXAMPLE_LABEL = "Try the Ratchadamri example";
