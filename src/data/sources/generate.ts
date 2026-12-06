// Regenerates clauses.json from the rules' citations (PK-72). Run after editing citations.ts:
//   node src/data/sources/generate.ts > src/data/sources/clauses.json && pnpm format
// clauses.test.ts fails until the two match again.
import { CITES } from "../../domain/rules/data/citations.ts";
import { SOURCES } from "../../domain/rules/sources.ts";
import type { Clause } from "./clauses.ts";

export function buildClauses(): Clause[] {
  return Object.entries(CITES).map(([id, c]) => ({
    id,
    source: c.source,
    clause: c.clause,
    page: c.page,
    thai: c.thai,
    english: c.english,
    sourceUrl: `${SOURCES[c.source].url}#page=${String(c.page)}`,
  }));
}

if (import.meta.url === `file://${process.argv[1] ?? ""}`) {
  console.log(JSON.stringify(buildClauses(), null, 2));
}
