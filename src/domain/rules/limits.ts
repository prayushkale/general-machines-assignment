// Legal limits for a plot (US1): one row per rule in DESIGN §7.3 order, strictest value wins
// (Building Control Act ss. 9–10 policy, FR-010). Pure numbers; no geometry beyond lengths.
import { hasResidential, type ConcreteBuildingType } from "../scenario/scenario.ts";
import { CITES } from "./data/citations.ts";
import { RULES } from "./data/pa5.ts";
import type { Citation, RuleId, RuleStatus, UseKind, ZoneRules } from "./types.ts";

export type LimitKey =
  | "setback"
  | "height-plane"
  | "floor-area"
  | "open-space"
  | "permeable"
  | "building-class"
  | "road-frontage"
  | "far-bonus";

export interface LimitRow {
  key: LimitKey;
  /** The rule that sets the value shown (the governing one where several compete). */
  ruleId: RuleId;
  /** cut = shapes the envelope; test = go / no-go gate; settle = unresolved in law. */
  kind: "cut" | "test" | "settle";
  label: string;
  meaning: string;
  op: "≤" | "≥" | "<" | "=";
  permitted: number | string;
  unit: string;
  /** The binding floor-area limit (DESIGN §7.3 "Governs" tag). */
  governing: boolean;
  /** Test rows only: does the plot pass the gate? */
  pass?: boolean;
  status: RuleStatus;
  /** Governing citations first. */
  citations: readonly Citation[];
  note?: string;
}

export interface LimitInput {
  areaM2: number;
  frontageLengthM: number;
  roadWidthM: number;
  zone: ZoneRules;
  buildingType: ConcreteBuildingType;
  /**
   * The road and frontage allow high-rise, but its 6 m setbacks leave no buildable area, so only a
   * low-rise building fits (TECH_RESEARCH §7.1-C). Every row then shows the low-rise rules.
   */
  highBlockedBySetbacks?: boolean;
  /**
   * High-rise is allowed, but the selected design stays low-rise because that fits more floor area
   * (research R7). Every row then shows the low-rise rules, and the class row says why.
   */
  lowRiseChosen?: boolean;
}

/** MR 33 ข้อ 1: high-rise ≥ 23 m; extra-large ≥ 10,000 m². */
export const HIGH_RISE_M = 23;
export const EXTRA_LARGE_M2 = 10_000;
/** MR 33 ข้อ 2: road and frontage thresholds. */
export const MIN_ROAD_M = 10;
export const MIN_ROAD_OVER_CAP_M = 18;
export const ROAD_CAP_M2 = 30_000;
export const MIN_FRONTAGE_M = 12;
/** MR 33 ข้อ 4. */
export const SETBACK_HIGH_M = 6;
/** BMA ข้อ 54: openings to neighbours, buildings over 9 m (research R4). */
export const SETBACK_SIDE_LOW_M = 3;
/** MR 33 ข้อ 6 / BMA ข้อ 52: open land as a share of the plot. */
const LAND_OPEN_RESIDENTIAL = 0.3;
const LAND_OPEN_OTHER = 0.1;
/** Plan ข้อ 57: the FAR bonus is capped at +20 %. MR 33 ข้อ 5: FAR ≤ 10:1. */
export const FAR_BONUS_MAX = 0.2;
export const MR33_FAR = 10;

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
/** Round a required minimum up to whole m², ignoring float noise (0.03 × 64,000 → 1,920). */
const ceilM2 = (x: number) => Math.ceil(x - 1e-6);

/**
 * BMA ข้อ 50 road-side setback from the plot edge for a low-rise building (research R4).
 * Every building type here is commercial, public or over 8 m, so a road under 10 m needs
 * 6 m from the centreline; the 3 m rule for roads under 6 m is weaker and never governs.
 */
export function lowRiseRoadSetbackM(roadWidthM: number): number {
  if (roadWidthM < 10) return 6 - roadWidthM / 2;
  if (roadWidthM <= 20) return roadWidthM / 10;
  return 2;
}

/**
 * Open land a building needs (FR-013): OSR × floor area or the land share of the plot (30 % with
 * housing, else 10 %), whichever is larger; at least half of it permeable. Whole m², rounded up.
 */
export function openSpaceRequired(
  zone: ZoneRules,
  buildingType: ConcreteBuildingType,
  areaM2: number,
  floorAreaM2: number,
): { osrM2: number; landM2: number; landShare: number; openM2: number; permeableM2: number } {
  const osrM2 = ceilM2(zone.osr * floorAreaM2);
  const landShare = hasResidential(buildingType) ? LAND_OPEN_RESIDENTIAL : LAND_OPEN_OTHER;
  const landM2 = ceilM2(landShare * areaM2);
  const openM2 = Math.max(osrM2, landM2);
  return {
    osrM2,
    landM2,
    landShare,
    openM2,
    permeableM2: ceilM2(zone.permeableShareOfOpen * openM2),
  };
}

export interface UseCap {
  maxRooms?: number;
  maxGfaM2?: number;
  minRoadM: number;
  citation: Citation;
}

/**
 * Use-in-zone road tests as caps (FR-015, research R9): a use over its threshold needs a wide
 * enough road or a station within 500 m, so without either the generator stops at the threshold.
 * When a zone sets several tiers for one use (e.g. ย.10 retail at 5,000 and 10,000 m²), the
 * strictest (lowest) failed tier governs.
 */
export function useCaps(
  zone: ZoneRules,
  roadWidthM: number,
  nearStation: boolean,
): Partial<Record<UseKind, UseCap>> {
  const caps: Partial<Record<UseKind, UseCap>> = {};
  if (nearStation) return caps;
  for (const t of zone.useTests) {
    if (roadWidthM >= t.minRoadM) continue;
    const prev = caps[t.use];
    if ("rooms" in t.threshold) {
      if (prev?.maxRooms !== undefined && prev.maxRooms <= t.threshold.rooms) continue;
      caps[t.use] = { maxRooms: t.threshold.rooms, minRoadM: t.minRoadM, citation: t.citation };
    } else {
      if (prev?.maxGfaM2 !== undefined && prev.maxGfaM2 <= t.threshold.gfaM2) continue;
      caps[t.use] = { maxGfaM2: t.threshold.gfaM2, minRoadM: t.minRoadM, citation: t.citation };
    }
  }
  return caps;
}

function rule(id: RuleId) {
  return RULES[id];
}

export function computeLimits(input: LimitInput): LimitRow[] {
  const { areaM2, frontageLengthM, roadWidthM: w, zone, buildingType } = input;
  const roadOk = w >= MIN_ROAD_M;
  // Frontage comes from projected corners, so allow float noise below exactly 12 m.
  const frontageOk = frontageLengthM >= MIN_FRONTAGE_M - 1e-6;
  const highBlocked = roadOk && frontageOk && input.highBlockedBySetbacks === true;
  const lowByChoice = roadOk && frontageOk && !highBlocked && input.lowRiseChosen === true;
  const highAllowed = roadOk && frontageOk && !highBlocked && !lowByChoice;

  // Floor-area cap: FAR, or the MR 33 road cap, whichever is lower.
  // Whole m², rounded down: a maximum never rounds up (float noise ignored).
  const farCap = Math.floor(zone.far * areaM2 + 1e-6);
  const roadCap = highAllowed
    ? w >= MIN_ROAD_OVER_CAP_M
      ? Infinity
      : ROAD_CAP_M2
    : EXTRA_LARGE_M2;
  // Low-rise only: 10,000 m² is itself extra-large, so the cap binds even when FAR equals it.
  const roadGoverns = highAllowed ? roadCap < farCap : roadCap <= farCap;
  const floorCap = roadGoverns ? roadCap : farCap;
  const farCites = [...zone.farCitations, ...rule("far").citations];
  const floorArea: LimitRow = {
    key: "floor-area",
    ruleId: roadGoverns ? "mr33-road" : "far",
    kind: "cut",
    label: "Floor-area cap",
    meaning: rule(roadGoverns ? "mr33-road" : "far").meaning,
    op: roadGoverns && !highAllowed ? "<" : "≤",
    permitted: floorCap,
    unit: "m²",
    governing: true,
    status: "in-force",
    citations: roadGoverns ? [...rule("mr33-road").citations, ...farCites] : farCites,
    note: roadGoverns
      ? `FAR ${fmt(zone.far)}:1 alone would allow ${fmt(farCap)} m²; the road caps it.`
      : `FAR ${fmt(zone.far)}:1 × ${fmt(areaM2)} m² of land.`,
  };

  // Setbacks: 6 m all round for high-rise / extra-large, else the Bangkok low-rise rules.
  const roadSideM = highAllowed ? SETBACK_HIGH_M : lowRiseRoadSetbackM(w);
  const setback: LimitRow = highAllowed
    ? {
        key: "setback",
        ruleId: "setback-high",
        kind: "cut",
        label: "Setback",
        meaning: rule("setback-high").meaning,
        op: "≥",
        permitted: SETBACK_HIGH_M,
        unit: "m",
        governing: false,
        status: "in-force",
        citations: rule("setback-high").citations,
        note: "On every boundary, above and below ground.",
      }
    : {
        key: "setback",
        ruleId: "setback-low",
        kind: "cut",
        label: "Setback",
        meaning: rule("setback-low").meaning,
        op: "≥",
        permitted: SETBACK_SIDE_LOW_M,
        unit: "m",
        governing: false,
        status: "in-force",
        citations: rule("setback-low").citations,
        note: `${fmt(SETBACK_SIDE_LOW_M)} m to neighbours; road side ${fmt(roadSideM)} m from the plot edge.`,
      };

  // Height plane: 2 × distance to the far side of the road, at the street-side setback line.
  // Low-rise only: the building must also stay under 23 m; the stricter of the two is shown.
  const streetLineM = 2 * (w + roadSideM);
  const planeText = `2 × (${fmt(w)} m road + ${fmt(roadSideM)} m)`;
  const lowRiseCaps = !highAllowed && streetLineM >= HIGH_RISE_M;
  const heightPlane: LimitRow = lowRiseCaps
    ? {
        key: "height-plane",
        ruleId: "building-class",
        kind: "cut",
        label: "Height plane",
        meaning: rule("building-class").meaning,
        op: "<",
        permitted: HIGH_RISE_M,
        unit: "m",
        governing: false,
        status: "in-force",
        citations: [
          ...rule("building-class").citations,
          ...rule("mr33-road").citations,
          ...rule("height-plane").citations,
        ],
        note: `Low-rise only, so under ${fmt(HIGH_RISE_M)} m. The height plane alone would allow ${fmt(streetLineM)} m at the street-side setback line: ${planeText}.`,
      }
    : {
        key: "height-plane",
        ruleId: "height-plane",
        kind: "cut",
        label: "Height plane",
        meaning: rule("height-plane").meaning,
        op: "≤",
        permitted: streetLineM,
        unit: "m",
        governing: false,
        status: "in-force",
        citations: rule("height-plane").citations,
        note: highAllowed
          ? `At the street-side setback line: ${planeText}. Rises further back.`
          : `At the street-side setback line: ${planeText}. The building must also stay under ${fmt(HIGH_RISE_M)} m.`,
      };

  // Open space: OSR (share of floor area) vs land open space (share of plot); larger wins.
  const open = openSpaceRequired(zone, buildingType, areaM2, floorCap);
  const { osrM2: osrReq, landM2: landReq, landShare, openM2: openReq } = open;
  const landGoverns = landReq > osrReq;
  const osrCites = [...zone.osrCitations, ...rule("osr").citations];
  const openSpace: LimitRow = {
    key: "open-space",
    ruleId: landGoverns ? "land-open" : "osr",
    kind: "cut",
    label: "Open space",
    meaning: rule(landGoverns ? "land-open" : "osr").meaning,
    op: "≥",
    permitted: openReq,
    unit: "m²",
    governing: false,
    status: "in-force",
    citations: landGoverns
      ? [...rule("land-open").citations, ...osrCites]
      : [...osrCites, ...rule("land-open").citations],
    note: `OSR ${fmt(zone.osr * 100)} % of ${fmt(floorCap)} m² = ${fmt(osrReq)} m²; ${fmt(landShare * 100)} % of land = ${fmt(landReq)} m². The larger applies.`,
  };

  const permeable: LimitRow = {
    key: "permeable",
    ruleId: "permeable",
    kind: "cut",
    label: "Permeable green",
    meaning: rule("permeable").meaning,
    op: "≥",
    permitted: open.permeableM2,
    unit: "m²",
    governing: false,
    status: "in-force",
    citations: zone.permeableCitations,
    note: `${fmt(zone.permeableShareOfOpen * 100)} % of the required open space, planted on natural ground.`,
  };

  const buildingClass: LimitRow = {
    key: "building-class",
    ruleId: "building-class",
    kind: "test",
    label: "Building class",
    meaning: rule("building-class").meaning,
    op: "=",
    permitted: highAllowed
      ? "High-rise allowed"
      : lowByChoice
        ? "Low-rise chosen"
        : "Low-rise only",
    unit: "",
    governing: false,
    pass: highAllowed || lowByChoice,
    status: "in-force",
    citations: rule("building-class").citations,
    note: highAllowed
      ? `${fmt(HIGH_RISE_M)} m+ or ${fmt(EXTRA_LARGE_M2)} m²+ is allowed here; MR 33 then applies.`
      : lowByChoice
        ? `High-rise is allowed here, but staying under ${fmt(HIGH_RISE_M)} m and under ${fmt(EXTRA_LARGE_M2)} m² fits more floor area on this plot, so this design follows the low-rise rules.`
        : highBlocked
          ? `The road and frontage pass MR 33 ข้อ 2, but its 6 m setbacks leave no buildable area: stay under ${fmt(HIGH_RISE_M)} m and under ${fmt(EXTRA_LARGE_M2)} m².`
          : `Must stay under ${fmt(HIGH_RISE_M)} m and under ${fmt(EXTRA_LARGE_M2)} m²: the road or frontage fails MR 33 ข้อ 2.`,
  };

  const roadNote = !roadOk
    ? `Road ${fmt(w)} m is under ${fmt(MIN_ROAD_M)} m: no high-rise or extra-large building.`
    : w >= MIN_ROAD_OVER_CAP_M
      ? `Road ${fmt(w)} m ≥ ${fmt(MIN_ROAD_OVER_CAP_M)} m: more than ${fmt(ROAD_CAP_M2)} m² allowed.`
      : `Road ${fmt(w)} m ≥ ${fmt(MIN_ROAD_M)} m but under ${fmt(MIN_ROAD_OVER_CAP_M)} m: up to ${fmt(ROAD_CAP_M2)} m².`;
  const frontageNote = frontageOk
    ? `Frontage ${fmt(frontageLengthM)} m ≥ ${fmt(MIN_FRONTAGE_M)} m.`
    : `Frontage ${fmt(frontageLengthM)} m is under ${fmt(MIN_FRONTAGE_M)} m: no high-rise or extra-large building.`;
  // MR 33 ข้อ 2: para 2 (road ≥ 18 m) applies over 30,000 m² of floor area, else para 1 (≥ 10 m).
  const overRoadCap = floorCap > ROAD_CAP_M2;
  const roadFrontage: LimitRow = {
    key: "road-frontage",
    ruleId: "mr33-road",
    kind: "test",
    label: "Road and frontage",
    meaning: rule("mr33-road").meaning,
    op: "≥",
    permitted: `Road ≥ ${fmt(overRoadCap ? MIN_ROAD_OVER_CAP_M : MIN_ROAD_M)} m, frontage ≥ ${fmt(MIN_FRONTAGE_M)} m`,
    unit: "",
    governing: false,
    pass: roadOk && frontageOk,
    status: "in-force",
    citations: overRoadCap
      ? [CITES.mr33Road2, CITES.mr33Road1]
      : [CITES.mr33Road1, CITES.mr33Road2],
    note: `${roadNote} ${frontageNote}`,
  };

  const bonusFar = zone.far * (1 + FAR_BONUS_MAX);
  const farBonus: LimitRow = {
    key: "far-bonus",
    ruleId: "far-bonus",
    kind: "settle",
    label: "FAR bonus",
    meaning:
      bonusFar > MR33_FAR
        ? rule("far-bonus").meaning
        : `The plan lets some projects build up to ${fmt(FAR_BONUS_MAX * 100)} % more floor area with approval; in this zone that stays within MR 33's ${fmt(MR33_FAR)}:1 cap, so the tool leaves it off until approved.`,
    op: "=",
    permitted: "Off",
    unit: "",
    governing: false,
    status: "to-settle",
    citations: rule("far-bonus").citations,
    note:
      bonusFar > MR33_FAR
        ? `The plan allows up to +${fmt(FAR_BONUS_MAX * 100)} % (FAR ${fmt(bonusFar)}:1), but MR 33 ข้อ 5 caps high-rise buildings at ${fmt(MR33_FAR)}:1. Which wins is not settled, so the bonus is left off.`
        : `Up to +${fmt(FAR_BONUS_MAX * 100)} % (FAR ${fmt(bonusFar)}:1) stays within MR 33's ${fmt(MR33_FAR)}:1, but each bonus needs approval, so it is left off.`,
  };

  return [
    setback,
    heightPlane,
    floorArea,
    openSpace,
    permeable,
    buildingClass,
    roadFrontage,
    farBonus,
  ];
}
