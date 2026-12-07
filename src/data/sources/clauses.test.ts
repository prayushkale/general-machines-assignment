// PK-72 AC1: the clauses the app cites, as static JSON (verbatim Thai, English, link, id).
import { describe, expect, it } from "vitest";
import { CITES } from "../../domain/rules/data/citations.ts";
import { SOURCES } from "../../domain/rules/sources.ts";
import { buildClauses } from "./generate.ts";
import raw from "./clauses.json";
import {
  CLAUSES,
  TRANSLATION_NOTE,
  clauseIdFor,
  clausesBySource,
  parseClauses,
} from "./clauses.ts";

describe("Sources clauses JSON (PK-72 AC1)", () => {
  // ~30–40 at PK-72; PK-84 added 4 EIA clauses; PK-47 added 8 ย.10 clauses (50 total).
  it("holds the cited clauses, each with a unique id", () => {
    expect(CLAUSES.length).toBeGreaterThanOrEqual(30);
    expect(CLAUSES.length).toBeLessThanOrEqual(60);
    expect(new Set(CLAUSES.map((c) => c.id)).size).toBe(CLAUSES.length);
  });

  it("covers Plan 2556, MR 33, MR 55 and BMA 2544", () => {
    const sources = new Set(CLAUSES.map((c) => c.source));
    for (const s of [
      "bkk-plan-2556",
      "mr33",
      "mr55",
      "bma-2544",
      "monre-eia-2566",
      "monre-eia-2568",
    ] as const) {
      expect(sources.has(s)).toBe(true);
    }
  });

  it("gives every clause verbatim Thai, an English translation and a source link", () => {
    for (const c of CLAUSES) {
      expect(c.thai).toMatch(/[฀-๿]/);
      expect(c.english.length).toBeGreaterThan(20);
      expect(c.english).not.toMatch(/[฀-๿]{6,}/);
      expect(c.sourceUrl).toBe(`${SOURCES[c.source].url}#page=${String(c.page)}`);
    }
  });

  it("matches the citations the rules use, word for word (no drift)", () => {
    // On failure: node src/data/sources/generate.ts > src/data/sources/clauses.json
    expect(CLAUSES, "clauses.json is out of date: rerun src/data/sources/generate.ts").toEqual(
      buildClauses(),
    );
  });

  it("only cites pages inside the archived source documents", () => {
    for (const c of CLAUSES) expect(c.page).toBeLessThanOrEqual(SOURCES[c.source].pages);
  });

  it("finds the clause id for any citation a rule row carries", () => {
    for (const [id, c] of Object.entries(CITES)) {
      expect(clauseIdFor(c)).toBe(id);
    }
    expect(clauseIdFor({ ...CITES.farDef, thai: "ไม่มี" })).toBeNull();
  });

  it("groups clauses by source document, in registry order", () => {
    const groups = clausesBySource();
    expect(groups.map((g) => g.source.id)).toEqual(
      Object.keys(SOURCES).filter((s) => CLAUSES.some((c) => c.source === s)),
    );
    expect(groups.reduce((n, g) => n + g.clauses.length, 0)).toBe(CLAUSES.length);
  });

  it("rejects a malformed file instead of rendering half a clause", () => {
    expect(() => parseClauses([{ id: "x", source: "nope" }])).toThrow();
    expect(parseClauses(raw)).toHaveLength(CLAUSES.length);
  });

  it("labels translations as machine translations checked against the primer (AC3)", () => {
    expect(TRANSLATION_NOTE).toBe("Machine translation, checked against DOMAIN_PRIMER.md");
  });
});
