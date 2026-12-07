// The checklist for a design (FR-034, FR-035; data-model.md ChecklistItem). One row per
// applicable rule, each with exactly one verdict:
// - pass / fail: a numeric comparison of the design against the limit (G10); a fail says the gap.
//   One Fail is not numeric: "fits", added when the solver rejects a design and no measured row
//   fails, so a failing design never shows an all-green checklist (it carries the solver's reason);
// - to-settle: the law reads two ways; both readings are shown and the stricter one applied. Also
//   "Report required" (PK-84): the EIA must be approved before the permit, an open item;
// - checked-later: not measurable on a concept massing (fire, accessibility, energy code).
// Every row cites at least one clause that resolves in SOURCES (G9).
import type { FloorUse, Sized } from "../design/types.ts";
import { subtract, totalArea } from "../geometry/clip.ts";
import { heightAt } from "../geometry/skyPlane.ts";
import { CITES } from "../rules/data/citations.ts";
import { RULES } from "../rules/data/pa5.ts";
import { LARGE_M2_PER_SPACE, OFFICE_M2_PER_SPACE, RETAIL_M2_PER_SPACE } from "../rules/parking.ts";
import {
  EXTRA_LARGE_M2,
  FAR_BONUS_MAX,
  HIGH_RISE_M,
  MIN_FRONTAGE_M,
  MIN_ROAD_M,
  MIN_ROAD_OVER_CAP_M,
  MR33_FAR,
  ROAD_CAP_M2,
} from "../rules/limits.ts";
import type { Citation, RuleId, UseKind, UseTest, ZoneRules } from "../rules/types.ts";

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

export type EiaOutcome = "Report required" | "Not required" | "Not triggered by size";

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
  /** Shown in place of the verdict word: "Report required" / "Not required" (the EIA, PK-84). */
  outcome?: EiaOutcome;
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

const thresholdOf = (t: UseTest) =>
  "rooms" in t.threshold ? t.threshold.rooms : t.threshold.gfaM2;
/** Short clause heading for prose: "ข้อ 17 para 2(9)(ก)" → "ข้อ 17". */
const clauseHead = (clause: string) => /^ข้อ\s+\d+/u.exec(clause)?.[0] ?? clause;

/** Use-in-zone road tests (FR-015) for the uses this design contains; one row per use. */
function useRows(d: Sized, ctx: ChecklistContext): ChecklistItem[] {
  const byUse = new Map<UseKind, UseTest[]>();
  for (const t of ctx.zone.useTests) {
    if (!d.floors.some((f) => f.use === t.use)) continue;
    const list = byUse.get(t.use);
    if (list) list.push(t);
    else byUse.set(t.use, [t]);
  }
  const rows: ChecklistItem[] = [];
  for (const [use, list] of byUse) {
    const sorted = [...list].sort((a, b) => thresholdOf(a) - thresholdOf(b));
    const [first] = sorted;
    if (!first) continue;
    const isRooms = "rooms" in first.threshold;
    if (isRooms && d.rooms === undefined) {
      throw new Error(`checklist: a design with ${use} floors has no rooms count`);
    }
    const value = isRooms ? (d.rooms ?? NaN) : useArea(d, use);
    const unit = isRooms ? "rooms" : "m²";
    const roadOk = (t: UseTest) => ctx.roadWidthM >= t.minRoadM - EPS;
    // Governing tier: highest exceeded tier whose road is too narrow, else lowest unmet-road cap,
    // else highest exceeded tier (passing on the road), else the lowest tier.
    const exceeded = sorted.filter((t) => value > thresholdOf(t) + EPS);
    const unmet = sorted.filter((t) => !roadOk(t));
    const t = exceeded.filter((x) => !roadOk(x)).at(-1) ?? unmet[0] ?? exceeded.at(-1) ?? first;
    const threshold = thresholdOf(t);
    const base = {
      key: `use-${use}` as const,
      label: USE_LABEL[use],
      citations: cites([t.citation]),
    };

    if (value <= threshold + EPS) {
      const note = roadOk(t)
        ? `At or under ${fmt(threshold)} ${unit}, so the road test does not apply.`
        : ctx.nearStation
          ? `At or under ${fmt(threshold)} ${unit}. Above that, the road (under ${fmt(t.minRoadM)} m) would need the station within 500 m.`
          : `Capped at ${fmt(threshold)} ${unit} by ${clauseHead(t.citation.clause)}: the road is under ${fmt(t.minRoadM)} m and no station is within 500 m.`;
      rows.push(measured({ ...base, op: "≤", permitted: threshold, proposed: value, unit, note }));
      continue;
    }
    if (roadOk(t) || !ctx.nearStation) {
      rows.push(
        measured({
          ...base,
          op: "≥",
          permitted: t.minRoadM,
          proposed: ctx.roadWidthM,
          unit: "m",
          subject: "road",
          note: `Over ${fmt(threshold)} ${unit} needs a road at least ${fmt(t.minRoadM)} m wide or a station within 500 m.`,
        }),
      );
      continue;
    }
    // Over the threshold on a narrow road: allowed only by the station, whose distance is not
    // measured here (the user's tick box), so it cannot be a Pass (G10).
    rows.push({
      ...base,
      verdict: "checked-later",
      note: `Over ${fmt(threshold)} ${unit} on a road under ${fmt(t.minRoadM)} m: allowed only because a station is within 500 m. Confirm the distance on the site plan.`,
    });
  }
  return rows;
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

/** MoNRE EIA notification 2566 Annex 4 rows 30 and 31: 80 rooms or units, 4,000 m². */
const EIA_COUNT = 80;
const EIA_AREA_M2 = 4000;

/** One size limit of one Annex 4 row: under it (`<`) needs no report, at or over it does. */
type EiaUnit = "rooms" | "units" | "m²" | "m";

interface EiaTest {
  triggered: boolean;
  permitted: number;
  proposed: number;
  unit: EiaUnit;
  /** "825 rooms, at least 80" or "50 rooms, under 80". */
  text: string;
}

function eiaTest(limit: number, value: number, unit: EiaUnit): EiaTest {
  const triggered = value >= limit - EPS;
  // Heights to 0.1 m; areas and counts whole, rounded down under a limit so they never read as it.
  const n =
    unit === "m"
      ? triggered
        ? fmt(value)
        : fmtUnder(value, limit)
      : fmt(triggered ? Math.round(value) : Math.floor(value), 0);
  const v = `${n} ${unit}`;
  const text = triggered
    ? `${v}, at least ${fmt(limit)} ${unit}`
    : `${v}, under ${fmt(limit)} ${unit}`;
  return { triggered, permitted: limit, proposed: value, unit, text };
}

/** An Annex 4 row that may apply to this design, with its size tests. */
interface EiaRow {
  name: string;
  citation: Citation;
  /** Count or height first, then floor area. */
  tests: readonly [EiaTest, EiaTest];
  /** Rows 30 and 31: the area test reads the whole building's floor area, parking included. */
  housing: boolean;
}

/** Rows 30 (hotel) and 31 (residential): the count, then the floor area. The notification's
 * "usable floor area" is read as the whole building's floor area, parking included (stricter). */
function housingRow(
  d: Sized,
  name: string,
  count: number | undefined,
  unit: "rooms" | "units",
  citation: Citation,
): EiaRow {
  if (count === undefined)
    throw new Error(`checklist: a design with ${unit} floors has no ${unit} count`);
  return {
    name,
    citation,
    tests: [eiaTest(EIA_COUNT, count, unit), eiaTest(EIA_AREA_M2, d.totalGfaM2, "m²")],
    housing: true,
  };
}

/**
 * Row 27 as replaced in 2568 (27.2–27.4): a high-rise (≥ 23 m) or extra-large (≥ 10,000 m²)
 * building used for retail or office, for the whole building (parking aside) or over a combined
 * 10,000 m². Undefined when the design's retail and office meet neither use test.
 */
function commercialRow(d: Sized): EiaRow | undefined {
  const retail = useArea(d, "retail");
  const office = useArea(d, "office");
  if (retail + office <= 0) return undefined;
  const whole = d.floors.every(
    (f) => f.use === "retail" || f.use === "office" || f.use === "parking",
  );
  if (!whole && retail + office < EXTRA_LARGE_M2 - EPS) return undefined;
  const uses = [retail > 0 ? "retail" : "", office > 0 ? "office" : ""]
    .filter(Boolean)
    .join(" and ");
  const name = whole
    ? `A ${uses} building, row 27`
    : `${fmt(retail + office, 0)} m² of ${uses} (row 27 counts 10,000 m² or more)`;
  return {
    name,
    citation: CITES.eiaHighRise,
    tests: [eiaTest(HIGH_RISE_M, d.heightM, "m"), eiaTest(EXTRA_LARGE_M2, d.totalGfaM2, "m²")],
    housing: false,
  };
}

const EIA_LABEL = "Environmental impact assessment (EIA)";
const EIA_STAGE =
  "The report must be approved before the building permit (or filed with the notification when building by notification).";
const EIA_RIVER =
  "A high-rise next to the Chao Phraya, the sea or a national park needs one too (row 27.1); this tool does not check the plot's surroundings.";

/** "Hotel, row 30: 825 rooms, at least 80 rooms; 64,000 m², at least 4,000 m²." */
const rowSentence = (r: EiaRow, tests: readonly EiaTest[]) =>
  `${r.name}: ${tests.map((t) => t.text).join("; ")}.`;

/**
 * The EIA row (PK-84, MoNRE notification 2566 Annex 4 as amended in 2568). "Report required" is
 * To settle (an approval still to get before the permit); "Not required" (hotel, residential) and
 * "Not triggered by size" (office, retail) are a Pass whose shown test holds. The shown test is
 * the first that triggers, else the first one. No row for a design with no hotel, residential,
 * retail or office floor (no floors at all, or parking only).
 */
function eiaRow(d: Sized): ChecklistItem | undefined {
  const has = (u: FloorUse) => d.floors.some((f) => f.use === u);
  const housing = [
    ...(has("hotel") ? [housingRow(d, "Hotel, row 30", d.rooms, "rooms", CITES.eiaHotel)] : []),
    ...(has("residential")
      ? [housingRow(d, "Residential, row 31", d.units, "units", CITES.eiaResidential)]
      : []),
  ];
  const commercial = commercialRow(d);
  const rows = commercial ? [...housing, commercial] : housing;
  const [firstRow] = rows;
  if (!firstRow) return undefined;
  const base = { key: "eia" as const, label: EIA_LABEL, op: "<" as const };

  const hits = rows.flatMap((r) => {
    const tests = r.tests.filter((t) => t.triggered);
    const [shown] = tests;
    return shown ? [{ row: r, tests, shown }] : [];
  });
  const [first] = hits;
  if (first) {
    const { shown } = first;
    const housingArea = hits.some((h) => h.row.housing && h.tests.some((t) => t.unit === "m²"));
    const parkingNote = housingArea ? " Floor area of the whole building, parking included." : "";
    return {
      ...base,
      verdict: "to-settle",
      outcome: "Report required",
      permitted: shown.permitted,
      proposed: shown.proposed,
      unit: shown.unit,
      note: `${hits.map((h) => rowSentence(h.row, h.tests)).join(" ")}${parkingNote} ${EIA_STAGE}`,
      citations: cites(
        [CITES.eiaCl3],
        hits.map((h) => h.row.citation),
      ),
    };
  }

  // Nothing triggers, so every test holds. Office and retail alone: say why row 27 does not apply.
  const shown = firstRow.tests[0];
  const high = d.heightM >= HIGH_RISE_M - EPS || d.totalGfaM2 >= EXTRA_LARGE_M2 - EPS;
  const why =
    housing.length > 0
      ? rows.map((r) => rowSentence(r, r.tests)).join(" ")
      : `No hotel or residential row applies, and the office and retail row (27) needs 23 m or 10,000 m²: ${firstRow.tests.map((t) => t.text).join("; ")}.`;
  return {
    ...base,
    verdict: "pass",
    outcome: housing.length > 0 ? "Not required" : "Not triggered by size",
    permitted: shown.permitted,
    proposed: shown.proposed,
    unit: shown.unit,
    note: high ? `${why} ${EIA_RIVER}` : why,
    citations: cites(rows.map((r) => r.citation)),
  };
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
      citations: cites(zone.permeableCitations),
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
        bonusFar > MR33_FAR
          ? `MR 33 ข้อ 5: high-rise and extra-large buildings are capped at FAR ${fmt(MR33_FAR)}:1.`
          : `MR 33 ข้อ 5: FAR ${fmt(bonusFar)}:1 stays within the ${fmt(MR33_FAR)}:1 cap, but each bonus needs approval.`,
      ],
      note:
        bonusFar > MR33_FAR
          ? "The stricter reading applies: no bonus is counted."
          : "Each bonus needs approval, so no bonus is counted.",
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
  );

  const eia = eiaRow(d);
  if (eia) items.push(eia);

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
