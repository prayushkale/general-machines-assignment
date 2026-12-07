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

/** Two decimals, no thousands separator, so a spreadsheet reads it as a number. An under-limit
 * value rounds down, so 22.999 m never reads as "23" against "< 23" (as in the drawer). */
function num(n: number | undefined, down = false): string {
  if (n === undefined) return "";
  const r = down ? Math.floor(n * 100 + 1e-9) / 100 : Math.round(n * 100) / 100;
  return String(r);
}

function notes(i: ChecklistItem): string {
  return [
    i.gap,
    ...(i.readings?.map((r, k) => `Reading ${String(k + 1)}: ${r}`) ?? []),
    i.note,
    i.knownGap ? "Known gap: source not archived" : undefined,
  ]
    .filter((s): s is string => Boolean(s))
    .join("\n");
}

function row(design: string, i: ChecklistItem, lookup: ClauseLookup): string[] {
  const measured = i.op !== undefined && i.permitted !== undefined;
  const texts = i.citations.map((c) => ({ c, t: lookup(c) }));
  const lines = (f: (x: (typeof texts)[number]) => string) => texts.map(f).join("\n");
  return [
    design,
    i.label,
    EXPORT_VERDICT_WORD[i.verdict],
    measured ? (i.op ?? "") : "",
    measured ? num(i.permitted) : "",
    measured ? num(i.proposed, i.op === "<") : "",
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

/** A cell a spreadsheet would run as a formula gets a leading apostrophe. A leading "-" stays,
 * so negative numbers remain numbers. */
function cell(s: string): string {
  const safe = /^[=+@]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** RFC 4180 CSV with a UTF-8 byte-order mark, so Excel opens Thai text correctly. */
export function toCsv(rows: readonly (readonly string[])[]): string {
  return `\uFEFF${rows.map((r) => `${r.map(cell).join(",")}\r\n`).join("")}`;
}

export function checklistCsv(designs: readonly ExportDesign[], lookup?: ClauseLookup): string {
  return toCsv(checklistTable(designs, lookup));
}

/** "checklist-ratchadamri-2026-12-07.csv": the plot's preset id or road name, slugged. */
export function checklistFileName(place: string, isoDate: string): string {
  const slug = place
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `checklist-${slug || "plot"}-${isoDate}.csv`;
}
