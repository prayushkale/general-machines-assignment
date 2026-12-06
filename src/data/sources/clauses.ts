// Sources panel data (PK-72): every clause the app cites, as static JSON.
// clauses.json is generated (generate.ts) from the rules' citations (domain/rules/data/citations.ts): the
// Thai is verbatim from the archived PDFs and the English was written at build time (no runtime
// translation key). clauses.test.ts fails if the two ever drift apart.
import * as v from "valibot";
import { SOURCES, type Citation, type SourceDoc, type SourceId } from "../../domain/index.ts";
import raw from "./clauses.json";

/** Shown under every English translation (spec S18 AC3). */
export const TRANSLATION_NOTE = "Machine translation, checked against DOMAIN_PRIMER.md";

const SOURCE_IDS = Object.keys(SOURCES) as [SourceId, ...SourceId[]];

const ClauseSchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  source: v.picklist(SOURCE_IDS),
  clause: v.pipe(v.string(), v.minLength(1)),
  page: v.pipe(v.number(), v.integer(), v.minValue(1)),
  thai: v.pipe(v.string(), v.minLength(1)),
  english: v.pipe(v.string(), v.minLength(1)),
  sourceUrl: v.pipe(v.string(), v.url()),
});

export type Clause = v.InferOutput<typeof ClauseSchema>;

/** Validates the file at load. A bad entry throws on import (a blank app, not half a clause);
 * clauses.test.ts runs the same parse in CI, so that cannot ship. */
export function parseClauses(input: unknown): readonly Clause[] {
  return v.parse(v.array(ClauseSchema), input);
}

export const CLAUSES: readonly Clause[] = parseClauses(raw);

const key = (c: Pick<Citation, "source" | "clause" | "thai">) =>
  `${c.source}|${c.clause}|${c.thai}`;
const BY_CITATION = new Map(CLAUSES.map((c) => [key(c), c.id]));

/** The Sources entry for a rule row's citation, or null if it is not in the file. */
export function clauseIdFor(citation: Pick<Citation, "source" | "clause" | "thai">): string | null {
  return BY_CITATION.get(key(citation)) ?? null;
}

/** Clauses grouped under their source document, in the registry's order. */
export function clausesBySource(): { source: SourceDoc; clauses: Clause[] }[] {
  return Object.values(SOURCES)
    .map((source) => ({ source, clauses: CLAUSES.filter((c) => c.source === source.id) }))
    .filter((g) => g.clauses.length > 0);
}
