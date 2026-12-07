// What "Ask about this plot" sends to Claude (PK-70 AC1): the current results and the clauses
// they cite, nothing else. No coordinates, no geometry, no place name: numbers and rule labels.
import { citationLabel, type Citation, type ChecklistItem } from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { TYPOLOGY_NAMES } from "./typologyNames.ts";

const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const labels = (cs: readonly Citation[]) => cs.map(citationLabel);

/** Heights as the app shows them: down to 0.1 m, so 22.999 m never reads "23 m" (fmtHeight). */
const floor1 = (n: number) => Math.floor(n * 10 + 1e-9) / 10;

const holds = (op: ChecklistItem["op"], a: number, b: number) =>
  op === "<" ? a < b : op === "≤" ? a <= b : a >= b;

/**
 * A proposed value rounded for Claude without crossing its limit: to the nearest step when that
 * keeps the test's outcome (63,999.9 ≤ 64,000 → 64,000, as the dock shows it), otherwise away
 * from the limit (22.999 < 23 → 22.99; 999.6 ≥ 1,000 fails → 999).
 */
function roundProposed(i: ChecklistItem, proposed: number): number {
  const step = i.unit === "m²" ? 1 : 0.01;
  const near = Math.round(proposed / step) * step;
  const keep = (n: number) => Math.round(n * 100) / 100;
  if (!i.op || i.permitted === undefined) return keep(near);
  if (holds(i.op, near, i.permitted) === holds(i.op, proposed, i.permitted)) return keep(near);
  const away = proposed < i.permitted ? Math.floor : Math.ceil;
  return keep(away(proposed / step) * step);
}

function checkRow(i: ChecklistItem) {
  return {
    rule: i.label,
    verdict: i.verdict,
    ...(i.outcome ? { outcome: i.outcome } : {}),
    ...(i.op && i.permitted !== undefined ? { test: `${i.op} ${String(r2(i.permitted))}` } : {}),
    ...(i.proposed !== undefined ? { proposed: roundProposed(i, i.proposed) } : {}),
    ...(i.unit ? { unit: i.unit } : {}),
    ...(i.gap ? { gap: i.gap } : {}),
    ...(i.readings ? { readings: i.readings } : {}),
    clauses: labels(i.citations),
  };
}

export function buildFacts(e: OkEvaluation) {
  const { rai, ngan, wah } = e.plot.areaRaiNganWah;
  return {
    plot: {
      areaM2: r0(e.plot.areaM2),
      areaThai: `${String(rai)} rai ${String(ngan)} ngan ${String(r1(wah))} sq wah`,
      frontageM: r1(e.plot.frontageLengthM),
    },
    zone: { code: e.zone.code, name: e.zone.name, far: e.zone.far, osr: e.zone.osr },
    envelope: {
      class: e.envelope.class === "high" ? "high-rise allowed" : "low-rise only",
      buildableFootprintM2: r0(e.envelope.insetAreaM2),
      heightAtStreetSetbackM: r1(e.envelope.streetLineHeightM),
      maxHeightM: r1(e.envelope.backLineHeightM),
    },
    notices: e.notices,
    limits: e.limits.map((l) => ({
      rule: l.label,
      meaning: l.meaning,
      limit: `${l.op} ${String(l.permitted)} ${l.unit}`.trim(),
      ...(l.governing ? { governsFloorArea: true } : {}),
      ...(l.pass !== undefined ? { plotPasses: l.pass } : {}),
      clauses: labels(l.citations),
    })),
    designs: e.designs.map((d) => {
      const { letter, name } = TYPOLOGY_NAMES[d.typology];
      return {
        name: `${letter} ${name}`,
        works: d.feasible,
        ...(d.failReason ? { failReason: d.failReason } : {}),
        ...(d.note ? { note: d.note } : {}),
        totalFloorAreaM2: r0(d.totalGfaM2),
        floorAreaCapM2: r0(d.gfaCapM2),
        farUsed: r2(d.farUsed),
        heightM: floor1(d.heightM),
        floorsAbove: d.floorsAbove,
        basementLevels: d.basementLevels,
        ...(d.units !== undefined ? { units: d.units } : {}),
        ...(d.rooms !== undefined ? { rooms: d.rooms } : {}),
        parking: { required: d.parking.required, provided: d.parking.provided },
        openSpaceM2: { provided: r0(d.openSpace.m2), required: r0(d.openSpace.requiredM2) },
        checklist: d.checklist.map(checkRow),
      };
    }),
  };
}

export type AiFacts = ReturnType<typeof buildFacts>;

/** Every clause the facts cite, one per label. */
function allCitations(e: OkEvaluation): Map<string, Citation> {
  const byLabel = new Map<string, Citation>();
  const add = (cs: readonly Citation[]) => {
    for (const c of cs) if (!byLabel.has(citationLabel(c))) byLabel.set(citationLabel(c), c);
  };
  for (const l of e.limits) add(l.citations);
  for (const d of e.designs) for (const i of d.checklist) add(i.citations);
  return byLabel;
}

/** Where `label` appears as a whole clause: "ข้อ 4" is not found inside "ข้อ 40". */
function wholeMatches(text: string, label: string): number[] {
  const at: number[] = [];
  for (let i = text.indexOf(label); i >= 0; i = text.indexOf(label, i + 1)) {
    if (!/[\p{L}\p{N}]/u.test(text.charAt(i + label.length))) at.push(i);
  }
  return at;
}

/**
 * The clauses an answer quotes, in the order it first quotes them. Longer labels are matched
 * first and blanked out, so "MR 55 ข้อ 2 (1)" is not also counted as "MR 55 ข้อ 2".
 */
export function citedClauses(answer: string, e: OkEvaluation): Citation[] {
  let rest = answer;
  const found: { at: number; c: Citation }[] = [];
  const byLabel = [...allCitations(e)].sort(([a], [b]) => b.length - a.length);
  for (const [label, c] of byLabel) {
    const at = wholeMatches(rest, label);
    const first = at[0];
    if (first === undefined) continue;
    found.push({ at: first, c });
    for (const i of at)
      rest = rest.slice(0, i) + "\u0000".repeat(label.length) + rest.slice(i + label.length);
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.c);
}
