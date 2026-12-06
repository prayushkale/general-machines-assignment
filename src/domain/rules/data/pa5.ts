// Rule data for zone พ.5 plus the building-law rules that apply in every zone (FR-019:
// a new zone is a new ZoneRules object, not new code). Every value cites its clause.
import type { Rule, RuleId, ZoneRules } from "../types.ts";
import { CITES } from "./citations.ts";

export const RULES: Readonly<Record<RuleId, Rule>> = {
  far: {
    id: "far",
    label: "Floor area ratio (FAR)",
    meaning:
      "Total floor area of every floor, divided by the land area, may not exceed the zone's ratio; MR 33 caps high-rise buildings at 10:1 in any zone.",
    citations: [CITES.farDef, CITES.mr33Far],
    status: "in-force",
  },
  osr: {
    id: "osr",
    label: "Open space ratio (OSR)",
    meaning:
      "Open land on the plot must be at least a set share of the building's total floor area, so a bigger building needs more open land.",
    citations: [CITES.osrDef],
    status: "in-force",
  },
  "land-open": {
    id: "land-open",
    label: "Open land share",
    meaning:
      "At least 30 % of the plot stays open if any part of the building is housing, otherwise 10 %; a hotel counts as a public building, not housing.",
    citations: [CITES.mr33Open, CITES.bmaOpen, CITES.bmaPublic, CITES.mr55Public],
    status: "in-force",
  },
  permeable: {
    id: "permeable",
    label: "Permeable green",
    meaning:
      "At least half of the required open space must be planted ground that lets water soak in.",
    citations: [CITES.permeable],
    status: "in-force",
  },
  "mr33-road": {
    id: "mr33-road",
    label: "Road and frontage test",
    meaning:
      "A high-rise or extra-large building needs at least 12 m of frontage on a public road at least 10 m wide, and at least 18 m wide above 30,000 m² of floor area.",
    citations: [CITES.mr33Road1, CITES.mr33Road2],
    status: "in-force",
  },
  "building-class": {
    id: "building-class",
    label: "High-rise and extra-large",
    meaning:
      "A building 23 m or taller is high-rise, and one with 10,000 m² or more of floor area is extra-large; either one brings in the stricter MR 33 rules.",
    citations: [CITES.mr33DefHighrise, CITES.mr33DefXl],
    status: "in-force",
  },
  "height-plane": {
    id: "height-plane",
    label: "Height plane",
    meaning:
      "At any point the building may be no taller than twice the horizontal distance from that point to the far side of the nearest public road.",
    citations: [CITES.bmaHeight, CITES.mr55Height, CITES.bmaRow],
    status: "in-force",
  },
  "setback-high": {
    id: "setback-high",
    label: "Setback (high-rise)",
    meaning:
      "Every part of a high-rise or extra-large building, above or below ground, stays at least 6 m from neighbouring land and the road.",
    citations: [CITES.mr33Setback],
    status: "in-force",
  },
  "setback-low": {
    id: "setback-low",
    label: "Setback (low-rise)",
    meaning:
      "A smaller building sets back from the road by an amount that depends on the road's width, and walls with windows stay 3 m from neighbours above 9 m.",
    citations: [CITES.bmaRoadSetback, CITES.bmaOpenings],
    status: "in-force",
  },
  "far-bonus": {
    id: "far-bonus",
    label: "FAR bonus",
    meaning:
      "The plan lets some projects (for example ones with public open space) build up to 20 % more floor area, but MR 33's 10:1 cap may forbid it, so the tool leaves it off.",
    citations: [CITES.farBonus, CITES.farBonusPublic, CITES.farBonusCap, CITES.mr33Far],
    status: "to-settle",
  },
  "strictest-wins": {
    id: "strictest-wins",
    label: "Strictest rule wins",
    meaning:
      "Ministerial regulations and the Bangkok ordinance both apply; where they overlap the tool uses the stricter value.",
    citations: [CITES.bcaS9, CITES.bcaS10],
    status: "in-force",
  },
};

export const PA5: ZoneRules = {
  code: "พ.5",
  name: "Commercial (main commercial centre)",
  far: 10,
  osr: 0.03,
  permeableShareOfOpen: 0.5,
  // Use-in-zone road tests (FR-015); a station within 500 m exempts each one.
  useTests: [
    {
      use: "hotel",
      threshold: { rooms: 80 },
      minRoadM: 12,
      stationExempt: true,
      citation: CITES.pa5Hotel,
    },
    {
      use: "retail",
      threshold: { gfaM2: 10_000 },
      minRoadM: 16,
      stationExempt: true,
      citation: CITES.pa5Retail,
    },
    {
      use: "office",
      threshold: { gfaM2: 10_000 },
      minRoadM: 12,
      stationExempt: true,
      citation: CITES.pa5Office,
    },
  ],
  farCitations: [CITES.pa5Far],
  osrCitations: [CITES.pa5Osr],
  permeableCitations: [CITES.permeable],
  citations: [CITES.pa5Zone],
};
