# ADR-003: Pure, deterministic domain core with rules as cited data

**In plain English:** All the law and all the geometry live in one sealed folder of plain
calculations that never touches the screen, the network or the clock, so every number can be
tested by feeding it inputs and checking the output. Each rule is a row of data carrying its Thai
clause and source page, so a number without a citation cannot exist.

- **Status:** Accepted · 2026-12-05 · Linear PK-32
- **Context:** Constitution I (traceable rules), III (accurate geometry), IV (test-first). Reviewers
  will try to break it; trust depends on every number being provable.

## Decision

- `src/domain/` exposes one entry point, `evaluate(input) → Evaluation`, plus small helpers
  (`contracts/domain-api.md`). Same input → same output; invalid input → coded issues, never an
  exception.
- Boundary enforced mechanically: ESLint `no-restricted-imports` (no React, MapLibre, Three, Terra
  Draw, zustand, or shell folders) and `no-restricted-globals/properties` (no `window`, `document`,
  `fetch`, `Math.random`, `Date`); domain tests run in Vitest's `node` environment.
- Rules are typed `as const satisfies ZoneRules` data in `src/domain/rules/data/<zone>.ts`. Each
  carries `Citation[]` (source id, clause, page, Thai text, English meaning). A test fails if any
  rule or checklist row lacks a citation resolving to `SOURCES` (SC-009).
- Each limit function returns `{ value, ruleId }`, so "governed by ข้อ …" is a by-product, not a
  lookup.
- Allowed third-party imports in the domain: `clipper2-ts`, `earcut`, `valibot` (pure libraries).

## Alternatives rejected

| Option | Why not |
|---|---|
| Rules as JSON files | Loses compile-time checking of shapes and rule-id unions; TS data is equally "data" |
| Logic inside React components / hooks | Untestable without a DOM; mixes rendering with law |
| A rules engine / DSL (json-rules-engine etc.) | Extra abstraction for ~25 rules; harder to cite and to type (Principle V) |

## Consequences

- (+) Benchmark, property and fuzz tests run in milliseconds without a browser.
- (+) Adding ย.10 (US6) is one new data file plus its citations.
- (−) The shell must convert map coordinates to local metres before calling the domain (helpers provided).
