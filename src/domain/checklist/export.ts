// Checklist export (PK-48, Story 12, T091, US7-1): every design's checklist as one CSV, one row
// per rule per design, with parameter, permitted, proposed, verdict and each cited clause in Thai
// and English. UTF-8 with a BOM so Excel shows the Thai; CRLF rows per RFC 4180.
import { citationLabel, sourcePageUrl } from "../rules/sources.ts";
import type { Citation } from "../rules/types.ts";
import type { ChecklistItem, Verdict } from "./checklist.ts";

export interface ExportDesign {
  /** The design's card name, e.g. "A Slab". */
  name: string;
  checklist: readonly ChecklistItem[];
}

/** The clause text written for a citation. The app passes the Sources data (clauses.json). */
export interface ClauseText {
  thai: string;
  english: string;
  url?: string;
}
export type ClauseLookup = (c: Citation) => ClauseText;

export const CSV_HEADER = [
  "Design",
  "Parameter",
  "Verdict",
  "Test",
  "Permitted",
  "Proposed",
  "Unit",
  "Gap or note",
  "Clause",
  "Clause (Thai)",
  "Clause (English)",
  "Source",
] as const;

/** The drawer's verdict words (ui/verdicts.ts VERDICT_WORD; a UI test keeps them equal). */
export const EXPORT_VERDICT_WORD: Record<Verdict, string> = {
  pass: "Pass",
  fail: "Fail",
  "to-settle": "To settle",
  "checked-later": "On drawings",
};

const ownText: ClauseLookup = (c) => ({ thai: c.thai, english: c.english });

/** No thousands separator, so a spreadsheet reads it as a number. An under-limit value rounds
 * down, so 22.999 m never reads as "23" against "< 23" (as in the drawer). */
function num(n: number, digits: number, down = false): string {
  const k = 10 ** digits;
  return String(down ? Math.floor(n * k + 1e-9) / k : Math.round(n * k) / k);
}

/** Permitted and proposed at two decimals, or four when two would show different values as
 * equal (a Fail reading "≤ 10, 10"). */
function numPair(permitted: number, proposed: number, down: boolean): [string, string] {
  const two: [string, string] = [num(permitted, 2), num(proposed, 2, down)];
  if (two[0] !== two[1] || Math.abs(permitted - proposed) < 1e-6) return two;
  return [num(permitted, 4), num(proposed, 4, down)];
}

function notes(i: ChecklistItem): string {
  return [
    i.gap,
    ...(i.readings?.map((r, k) => `Reading ${String(k + 1)}: ${r}`) ?? []),
    ...(i.breakdown ?? []),
    i.note,
    i.knownGap ? "Known gap: source not archived" : undefined,
  ]
    .filter((s): s is string => Boolean(s))
    .join("\n");
}

function row(design: string, i: ChecklistItem, lookup: ClauseLookup): string[] {
  const measured =
    i.op !== undefined && i.permitted !== undefined && i.proposed !== undefined
      ? numPair(i.permitted, i.proposed, i.op === "<")
      : null;
  const texts = i.citations.map((c) => ({ c, t: lookup(c) }));
  const lines = (f: (x: (typeof texts)[number]) => string) => texts.map(f).join("\n");
  return [
    design,
    i.label,
    EXPORT_VERDICT_WORD[i.verdict],
    measured ? (i.op ?? "") : "",
    measured?.[0] ?? "",
    measured?.[1] ?? "",
    measured ? (i.unit ?? "") : "",
    notes(i),
    lines(({ c }) => citationLabel(c)),
    lines(({ t }) => t.thai),
    lines(({ t }) => t.english),
    lines(({ c, t }) => t.url ?? sourcePageUrl(c.source, c.page)),
  ];
}

/** The header, then one row per checklist item of every design, in checklist order. */
export function checklistTable(
  designs: readonly ExportDesign[],
  lookup: ClauseLookup = ownText,
): string[][] {
  return [
    [...CSV_HEADER],
    ...designs.flatMap((d) => d.checklist.map((i) => row(d.name, i, lookup))),
  ];
}

/** A cell a spreadsheet would run as a formula gets a leading apostrophe (OWASP CSV injection).
 * A leading "-" stays, so negative numbers remain numbers; every cell is app data today. */
function cell(s: string): string {
  const safe = /^[=+@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** RFC 4180 CSV with a UTF-8 byte-order mark, so Excel opens Thai text correctly. */
export function toCsv(rows: readonly (readonly string[])[]): string {
  return `\uFEFF${rows.map((r) => `${r.map(cell).join(",")}\r\n`).join("")}`;
}

export function checklistCsv(designs: readonly ExportDesign[], lookup?: ClauseLookup): string {
  return toCsv(checklistTable(designs, lookup));
}

/** "checklist-ratchadamri-2026-12-07.csv": the plot's preset id or road name, slugged. An
 * out-of-date result (the input is invalid) says so, so it is never shared as current. */
export function checklistFileName(place: string, isoDate: string, stale = false): string {
  const slug = place
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `checklist-${slug || "plot"}-${isoDate}${stale ? "-out-of-date" : ""}.csv`;
}
