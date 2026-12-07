// The checklist for a design (FR-034, FR-035; data-model.md ChecklistItem). One row per
// applicable rule, each with exactly one verdict:
// - pass / fail: a numeric comparison of the design against the limit (G10); a fail says the gap.
//   One Fail is not numeric: "fits", added when the solver rejects a design and no measured row
//   fails, so a failing design never shows an all-green checklist (it carries the solver's reason);
// - to-settle: the law reads two ways; both readings are shown and the stricter one applied;
// - checked-later: not measurable on a concept massing (fire, accessibility, energy code), plus
//   the EIA, listed as a known gap because its trigger source is not archived (FR-035).
// Every row cites at least one clause that resolves in SOURCES (G9).
import type { FloorUse, Sized } from "../design/types.ts";
import { subtract, totalArea } from "../geometry/clip.ts";
import { heightAt } from "../geometry/skyPlane.ts";
import { CITES } from "../rules/data/citations.ts";
import { RULES } from "../rules/data/pa5.ts";
import { LARGE_M2_PER_SPACE, OFFICE_M2_PER_SPACE, RETAIL_M2_PER_SPACE } from "../rules/parking.ts";
import {
  FAR_BONUS_MAX,
  HIGH_RISE_M,
  MIN_FRONTAGE_M,
  MIN_ROAD_M,
  MIN_ROAD_OVER_CAP_M,
  MR33_FAR,
  ROAD_CAP_M2,
} from "../rules/limits.ts";
import type { Citation, RuleId, UseKind, ZoneRules } from "../rules/types.ts";

/** Every verdict, in drawer order (DESIGN §7.6): Fail → To settle → Pass → On drawings. */
export const VERDICT_ORDER = ["fail", "to-settle", "pass", "checked-later"] as const;
export type Verdict = (typeof VERDICT_ORDER)[number];

export type ChecklistKey =
  | "setback"
  | "height-plane"
  | "low-rise-height"
  | "floor-area"
  | "road"
  | "frontage"
  | "open-space"
  | "permeable"
  | "parking"
  | "use-hotel"
  | "use-retail"
  | "use-office"
  | "far-bonus"
  | "fire"
  | "accessibility"
  | "energy"
  | "eia"
  | "fits";

type Op = "≤" | "≥" | "<";

export interface ChecklistItem {
  key: ChecklistKey;
  label: string;
  verdict: Verdict;
  /** Pass and fail rows only: `proposed op permitted` is the test, in `unit`. */
  op?: Op;
  permitted?: number;
  proposed?: number;
  unit?: string;
  /** Fail rows: "needs road ≥ 18 m, have 12 m". */
  gap?: string;
  /** To-settle rows: the two readings of the law. */
  readings?: readonly [string, string];
  /** How the numbers were reached, one line each (the parking row, PK-89). */
  breakdown?: readonly string[];
  note?: string;
  /** The rule's source is not archived, so the tool cannot check it at all (FR-035). */
  knownGap?: true;
  citations: readonly [Citation, ...Citation[]];
}

export interface ChecklistContext {
  plotAreaM2: number;
  roadWidthM: number;
  frontageLengthM: number;
  zone: ZoneRules;
  nearStation: boolean;
}

const EPS = 1e-6;
const fmt = (n: number, digits = 1) => n.toLocaleString("en-US", { maximumFractionDigits: digits });
/** Fail gap numbers: one decimal, or three when one decimal would make them read as equal. */
function fmtPair(permitted: number, proposed: number): [string, string] {
  const a = fmt(permitted);
  const b = fmt(proposed);
  return a === b ? [fmt(permitted, 3), fmt(proposed, 3)] : [a, b];
}

function holds(proposed: number, op: Op, permitted: number): boolean {
  if (op === "≤") return proposed <= permitted + EPS;
  if (op === "≥") return proposed >= permitted - EPS;
  return proposed < permitted;
}

/** Citations of the given rules and extra clauses, repeats dropped; never empty. */
function cites(...lists: readonly (readonly Citation[])[]): readonly [Citation, ...Citation[]] {
  const all = lists.flat();
  const unique = all.filter((c, i) => all.indexOf(c) === i);
  const [first, ...rest] = unique;
  if (!first) throw new Error("checklist: a row needs at least one citation");
  return [first, ...rest];
}
const rule = (id: RuleId) => RULES[id].citations;

interface Measured {
  key: ChecklistKey;
  label: string;
  op: Op;
  permitted: number;
  proposed: number;
  unit: string;
  /** What the gap text names, e.g. "road" in "needs road ≥ 18 m". */
  subject?: string;
  note?: string;
  citations: readonly [Citation, ...Citation[]];
}

function measured(m: Measured): ChecklistItem {
  const { subject, ...row } = m;
  const pass = holds(m.proposed, m.op, m.permitted);
  const u = m.unit ? ` ${m.unit}` : "";
  const what = subject ? `${subject} ` : "";
  const [permitted, proposed] = fmtPair(m.permitted, m.proposed);
  return {
    ...row,
    verdict: pass ? "pass" : "fail",
    ...(pass ? {} : { gap: `needs ${what}${m.op} ${permitted}${u}, have ${proposed}${u}` }),
  };
}

/** Below this, floor area "outside" the setback line is polygon-clipping noise. */
const CLIP_NOISE_M2 = 0.01;

/** Floor area outside the setback line, summed over every floor, basements included. */
function outsideSetbackM2(d: Sized): number {
  const m2 = d.floors.reduce(
    (s, f) => s + totalArea(subtract(f.footprint, d.envelope.insetPolygon)),
    0,
  );
  return m2 < CLIP_NOISE_M2 ? 0 : m2;
}

/** The floor corner that comes closest to (or furthest through) the height plane. */
function worstPlanePoint(d: Sized): { planeM: number; topM: number } {
  let worst = { planeM: d.envelope.streetLineHeightM, topM: 0 };
  let margin = Infinity;
  for (const f of d.floors) {
    if (f.level < 0) continue;
    for (const ring of f.footprint) {
      for (const v of ring) {
        const planeM = heightAt(d.envelope.plane, v);
        // A plane that cannot be measured must fail the row, never pass it at a default 0 m.
        if (!Number.isFinite(planeM)) return { planeM: NaN, topM: f.topM };
        if (planeM - f.topM < margin) {
          margin = planeM - f.topM;
          worst = { planeM, topM: f.topM };
        }
      }
    }
  }
  return worst;
}

const useArea = (d: Sized, use: FloorUse) =>
  d.floors.filter((f) => f.use === use).reduce((s, f) => s + f.areaM2, 0);

const USE_LABEL: Record<UseKind, string> = {
  hotel: "Hotel rooms (zone use test)",
  retail: "Retail floor area (zone use test)",
  office: "Office floor area (zone use test)",
};

/** Plan ข้อ 22 use-in-zone road tests (FR-015) for the uses this design contains. */
function useRows(d: Sized, ctx: ChecklistContext): ChecklistItem[] {
  return ctx.zone.useTests.flatMap((t): ChecklistItem[] => {
    if (!d.floors.some((f) => f.use === t.use)) return [];
    const key: ChecklistKey = `use-${t.use}`;
    const isRooms = "rooms" in t.threshold;
    const threshold = "rooms" in t.threshold ? t.threshold.rooms : t.threshold.gfaM2;
    if (isRooms && d.rooms === undefined) {
      throw new Error(`checklist: a design with ${t.use} floors has no rooms count`);
    }
    const value = isRooms ? (d.rooms ?? NaN) : useArea(d, t.use);
    const unit = isRooms ? "rooms" : "m²";
    const base = { key, label: USE_LABEL[t.use], citations: cites([t.citation]) };
    const roadOk = ctx.roadWidthM >= t.minRoadM - EPS;

    if (value <= threshold + EPS) {
      const note = roadOk
        ? `At or under ${fmt(threshold)} ${unit}, so the road test does not apply.`
        : ctx.nearStation
          ? `At or under ${fmt(threshold)} ${unit}. Above that, the road (under ${fmt(t.minRoadM)} m) would need the station within 500 m.`
          : `Capped at ${fmt(threshold)} ${unit} by ข้อ 22: the road is under ${fmt(t.minRoadM)} m and no station is within 500 m.`;
      return [measured({ ...base, op: "≤", permitted: threshold, proposed: value, unit, note })];
    }
    if (roadOk || !ctx.nearStation) {
      return [
        measured({
          ...base,
          op: "≥",
          permitted: t.minRoadM,
          proposed: ctx.roadWidthM,
          unit: "m",
          subject: "road",
          note: `Over ${fmt(threshold)} ${unit} needs a road at least ${fmt(t.minRoadM)} m wide or a station within 500 m.`,
        }),
      ];
    }
    // Over the threshold on a narrow road: allowed only by the station, whose distance is not
    // measured here (the user's tick box), so it cannot be a Pass (G10).
    return [
      {
        ...base,
        verdict: "checked-later",
        note: `Over ${fmt(threshold)} ${unit} on a road under ${fmt(t.minRoadM)} m: allowed only because a station is within 500 m. Confirm the distance on the site plan.`,
      },
    ];
  });
}

/** The fewest decimals (whole m² first) that keep `m2 ÷ perSpace`, rounded up, equal to `count`,
 * so the division shown always gives the count shown (ข้อ 85 rounds the exact area). */
function fmtDivisible(m2: number, perSpace: number, count: number): string {
  for (let digits = 0; digits < 4; digits++) {
    const s = fmt(m2, digits);
    if (Math.ceil(Number(s.replaceAll(",", "")) / perSpace - 1e-9) === count) return s;
  }
  return fmt(m2, 4);
}

/** The parking count shown step by step (PK-89): spaces per use, the ข้อ 84(16) large-building
 * minimum and which governs, then the provided spaces by where they sit. */
function parkingBreakdown(d: Sized): string[] {
  const p = d.parking;
  const n = (x: number) => fmt(x, 0);
  const perM2 = (count: number, m2: number, perSpace: number) =>
    `${n(count)} (${fmtDivisible(m2, perSpace, count)} m² ÷ ${String(perSpace)})`;
  const uses = [
    p.byUse.retail > 0 && `retail ${perM2(p.byUse.retail, p.byUseM2.retail, RETAIL_M2_PER_SPACE)}`,
    p.byUse.office > 0 && `office ${perM2(p.byUse.office, p.byUseM2.office, OFFICE_M2_PER_SPACE)}`,
    p.byUse.hotel > 0 && `hotel ${n(p.byUse.hotel)} (${n(d.rooms ?? 0)} rooms)`,
    p.byUse.residential > 0 && `condo ${n(p.byUse.residential)} (${n(d.units ?? 0)} units)`,
  ].filter((t): t is string => Boolean(t));
  const sum = p.byUse.retail + p.byUse.office + p.byUse.hotel + p.byUse.residential;
  // To settle (PK-83): this minimum is reading 1's, with the parking floors in the floor area.
  const min = p.unsettled
    ? "Large-building minimum (parking floors counted)"
    : "Large-building minimum";
  const large =
    p.largeBuildingMin === null
      ? `Not a large building (ข้อ 5(101)), so no 1 per ${String(LARGE_M2_PER_SPACE)} m² minimum`
      : `${min}: ${perM2(p.largeBuildingMin, d.totalGfaM2, LARGE_M2_PER_SPACE)}; ${
          p.governs === "large-building"
            ? "it governs over the per-use total"
            : "the per-use total governs"
        }`;
  return [
    `By use: ${uses.length > 0 ? uses.join(" + ") : "no use floor area"} = ${n(sum)}`,
    large,
    `Provided: ${n(p.basementSpaces)} in the basement + ${n(p.podiumSpaces)} on podium floors = ${n(p.provided)}`,
  ];
}

/** The parking note (PK-89): which total governs, and the two open readings of ข้อ 84 the
 * per-use total takes, named when they apply. */
function parkingNote(d: Sized): string {
  const used = [
    d.parking.byUseM2.retail > 0 &&
      `the whole retail floor counts at 1 space per ${String(RETAIL_M2_PER_SPACE)} m²`,
    d.parking.byUse.hotel > 0 && "hotel spaces follow ข้อ 84(2)",
  ].filter((t): t is string => Boolean(t));
  const list = used.join(", and ");
  if (d.parking.governs === "large-building") {
    const governs = `The large-building minimum (1 space per ${String(LARGE_M2_PER_SPACE)} m²) governs.`;
    return used.length === 0 ? governs : `${governs} Readings used for the per-use total: ${list}.`;
  }
  if (used.length === 0) return "Spaces per use, each use rounded up.";
  return `Reading${used.length > 1 ? "s" : ""} used: ${list}.`;
}

/** BMA ข้อ 84–85 clauses for the uses this design contains. */
function parkingCites(d: Sized): readonly [Citation, ...Citation[]] {
  const uses = new Set(d.floors.map((f) => f.use));
  uses.delete("parking");
  const list: Citation[] = [];
  if (d.parking.governs === "large-building") list.push(CITES.bmaParkingLarge);
  if (uses.has("hotel")) list.push(CITES.bmaParkingHotel);
  if (uses.has("residential")) list.push(CITES.bmaParkingCondo);
  if (uses.has("retail")) list.push(CITES.bmaParkingRetail);
  if (uses.has("office")) list.push(CITES.bmaParkingOffice);
  if (uses.size > 1) list.push(CITES.bmaParkingMixed);
  return cites(list, [CITES.bmaParkingLarge]);
}

const LOW_RISE = "under 23 m and under 10,000 m² of floor area";

/** Why a design is low-rise: the MR 33 ข้อ 2 road or frontage test when it fails (US3-2). */
function lowRiseNote({ roadWidthM, frontageLengthM }: ChecklistContext): string {
  const only = `(MR 33 ข้อ 2), so only a low-rise building is allowed: ${LOW_RISE}.`;
  if (roadWidthM < MIN_ROAD_M)
    return `The ${fmtUnder(roadWidthM, MIN_ROAD_M)} m road is under ${fmt(MIN_ROAD_M)} m ${only}`;
  if (frontageLengthM < MIN_FRONTAGE_M - EPS)
    return `The ${fmtUnder(frontageLengthM, MIN_FRONTAGE_M)} m frontage is under ${fmt(MIN_FRONTAGE_M)} m ${only}`;
  return `A low-rise building stays ${LOW_RISE}.`;
}

/** The fewest decimals that keep `n` reading below `limit` (9.99 never shows as "10"). */
function fmtUnder(n: number, limit: number): string {
  for (let digits = 1; digits < 6; digits++) {
    const s = fmt(n, digits);
    if (Number(s.replaceAll(",", "")) < limit) return s;
  }
  return fmt(n, 6);
}

export function buildChecklist(d: Sized, ctx: ChecklistContext): ChecklistItem[] {
  const { zone } = ctx;
  const high = d.class === "high";
  const items: ChecklistItem[] = [];

  items.push(
    measured({
      key: "setback",
      label: "Setback",
      op: "≤",
      permitted: 0,
      proposed: Math.round(outsideSetbackM2(d)),
      unit: "m²",
      subject: "floor area outside the setback line",
      note: high
        ? "6 m from every boundary, above and below ground. Measured as the floor area outside the setback line, which must be 0 m²."
        : "Low-rise setbacks from the road and neighbours. Measured as the floor area outside the setback line on every floor, which must be 0 m².",
      citations: cites(rule(high ? "setback-high" : "setback-low")),
    }),
  );

  const plane = worstPlanePoint(d);
  items.push(
    measured({
      key: "height-plane",
      label: "Height plane",
      op: "≤",
      permitted: plane.planeM,
      proposed: plane.topM,
      unit: "m",
      subject: "height",
      note: "Checked at every floor corner: no taller than twice the distance to the far side of the road.",
      citations: cites(rule("height-plane")),
    }),
  );

  if (!high) {
    items.push(
      measured({
        key: "low-rise-height",
        label: "Under 23 m (low-rise)",
        op: "<",
        permitted: HIGH_RISE_M,
        proposed: d.heightM,
        unit: "m",
        subject: "height",
        note: lowRiseNote(ctx),
        citations: cites(rule("building-class")),
      }),
    );
  }

  const farCap = Math.floor(zone.far * ctx.plotAreaM2 + EPS);
  const capBy: RuleId = d.gfaCapM2 >= farCap ? "far" : high ? "mr33-road" : "building-class";
  items.push(
    measured({
      key: "floor-area",
      label: "Floor-area cap",
      op: "≤",
      permitted: d.gfaCapM2,
      proposed: d.totalGfaM2,
      unit: "m²",
      note:
        capBy === "far"
          ? `FAR ${fmt(zone.far)}:1 × ${fmt(ctx.plotAreaM2)} m² of land; parking floors count.`
          : capBy === "mr33-road"
            ? `The road caps it below FAR ${fmt(zone.far)}:1 (${fmt(farCap)} m²); parking floors count.`
            : `Low-rise: under ${fmt(10_000)} m², below FAR ${fmt(zone.far)}:1 (${fmt(farCap)} m²).`,
      citations:
        capBy === "far" ? cites(zone.farCitations, rule("far")) : cites(rule(capBy), rule("far")),
    }),
  );

  if (high) {
    const big = d.totalGfaM2 > ROAD_CAP_M2 + EPS;
    items.push(
      measured({
        key: "road",
        label: "Road width (MR 33)",
        op: "≥",
        permitted: big ? MIN_ROAD_OVER_CAP_M : MIN_ROAD_M,
        proposed: ctx.roadWidthM,
        unit: "m",
        subject: "road",
        note: big
          ? `Over ${fmt(ROAD_CAP_M2)} m² of floor area needs a road at least ${fmt(MIN_ROAD_OVER_CAP_M)} m wide.`
          : `A high-rise or extra-large building needs a road at least ${fmt(MIN_ROAD_M)} m wide.`,
        citations: cites(rule("mr33-road")),
      }),
      measured({
        key: "frontage",
        label: "Frontage (MR 33)",
        op: "≥",
        permitted: MIN_FRONTAGE_M,
        proposed: ctx.frontageLengthM,
        unit: "m",
        subject: "frontage",
        note: "At least 12 m of the plot must touch that road.",
        citations: cites(rule("mr33-road")),
      }),
    );
  }

  const open = d.openSpace;
  items.push(
    measured({
      key: "open-space",
      label: "Open space",
      op: "≥",
      permitted: open.requiredM2,
      proposed: open.m2,
      unit: "m²",
      subject: "open space",
      note: "Plot land with no building above ground; the larger of OSR and the open-land share.",
      citations: cites(zone.osrCitations, rule("osr"), rule("land-open")),
    }),
    measured({
      key: "permeable",
      label: "Permeable green",
      op: "≥",
      permitted: open.permeableRequiredM2,
      proposed: open.permeableM2,
      unit: "m²",
      subject: "permeable ground",
      note: "Natural ground with nothing over or under it, basements included.",
      citations: cites(zone.permeableCitations, rule("permeable")),
    }),
  );

  const unsettled = d.parking.unsettled;
  if (d.floors.length > 0 && unsettled) {
    // No fixed point (PK-83): the two readings of "พื้นที่อาคาร" in ข้อ 84(16), both shown.
    items.push({
      key: "parking",
      label: "Parking",
      verdict: "to-settle",
      readings: [
        `BMA ข้อ 5(62): parking floors count as floor area: needs ${fmt(d.parking.required)} spaces, ${fmt(d.parking.provided)} placed, and each space added needs more.`,
        `Parking floors left out of the floor area: needs ${fmt(unsettled.withoutParkingFloors)} spaces.`,
      ],
      breakdown: parkingBreakdown(d),
      note: `The stricter reading applies: the parking count does not settle. ${parkingNote(d)}`,
      citations: parkingCites(d),
    });
  } else if (d.floors.length > 0) {
    items.push({
      ...measured({
        key: "parking",
        label: "Parking",
        op: "≥",
        permitted: d.parking.required,
        proposed: d.parking.provided,
        unit: "spaces",
        note: parkingNote(d),
        citations: parkingCites(d),
      }),
      breakdown: parkingBreakdown(d),
    });
  }

  items.push(...useRows(d, ctx));

  const bonusFar = zone.far * (1 + FAR_BONUS_MAX);
  items.push(
    {
      key: "far-bonus",
      label: "FAR bonus",
      verdict: "to-settle",
      readings: [
        `Plan 2556 ข้อ 57: up to +${fmt(FAR_BONUS_MAX * 100)} % floor area (FAR ${fmt(bonusFar)}:1), with approval.`,
        `MR 33 ข้อ 5: high-rise and extra-large buildings are capped at FAR ${fmt(MR33_FAR)}:1.`,
      ],
      note: "The stricter reading applies: no bonus is counted.",
      citations: cites(rule("far-bonus")),
    },
    {
      key: "fire",
      label: "Fire safety",
      verdict: "checked-later",
      note: "Escape stairs, alarms, sprinklers and fire-fighting access are checked on the permit drawings.",
      citations: cites([CITES.bcaS8Fire, CITES.bcaS39bis6]),
    },
    {
      key: "accessibility",
      label: "Accessibility",
      verdict: "checked-later",
      note: "Access for disabled and elderly people is certified by the architect and engineer on the permit drawings.",
      citations: cites([CITES.bcaS39bis6]),
    },
    {
      key: "energy",
      label: "Energy code",
      verdict: "checked-later",
      note: "Lighting, ventilation and air-conditioning rules are checked on the permit drawings.",
      citations: cites([CITES.bcaS8Systems, CITES.bcaS39bis6]),
    },
    {
      key: "eia",
      label: "Environmental impact assessment (EIA)",
      verdict: "checked-later",
      knownGap: true,
      note: "Known gap: the EIA trigger thresholds are not archived, so this tool cannot say whether a report is required.",
      citations: cites([CITES.bcaS39bis6]),
    },
  );

  // The solver rejected the design for a reason no measured row shows ("No room is left for
  // offices above the podium", "No floor fits"): say so, so the checklist never reads all green.
  if (!d.feasible && !items.some((i) => i.verdict === "fail")) {
    items.push({
      key: "fits",
      label: "Fits inside the allowed space",
      verdict: "fail",
      gap: d.failReason ?? "The design does not fit inside the allowed space.",
      note: "The building's uses must fit inside the setbacks, the height plane and the floor-area cap.",
      citations: cites(
        rule(high ? "setback-high" : "setback-low"),
        rule("height-plane"),
        rule("far"),
      ),
    });
  }

  return items;
}

export function verdictCounts(items: readonly ChecklistItem[]): Record<Verdict, number> {
  const counts: Record<Verdict, number> = { pass: 0, fail: 0, "to-settle": 0, "checked-later": 0 };
  for (const i of items) counts[i.verdict]++;
  return counts;
}
