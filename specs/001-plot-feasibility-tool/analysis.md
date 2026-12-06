# Cross-Artifact Consistency Audit (Stage 5, PK-35, 2026-12-06)

Artifacts checked: `spec.md`, `plan.md`, `data-model.md`, `contracts/*`, `quickstart.md`, `DESIGN.md`, `tasks.md`, constitution v1.0.0.

## Coverage

| Set | Count | Mapped to a story in tasks.md |
|---|---|---|
| Functional requirements (FR-001 … FR-055, incl. FR-031a) | 41 | 41 (FR-015 was missing; added to Story 3) |
| Success criteria SC-001 … SC-010 | 10 | 10 (SC-010 by manual walkthrough, Story 9) |
| Acceptance scenarios US1–US4 (P1–P4) | 19 | 19 |
| Stretch scenarios US5–US7 | 3 | 3 (Stories 10–12) |
| Contract guarantees G1–G11 | 11 | 11 |
| Quickstart validations V1–V10 | 10 | 10 |
| DESIGN §8 view states | 7 views | each assigned to the story that first builds the view |

## Findings and fixes

| # | Severity | Finding | Fix (in place) |
|---|---|---|---|
| A1 | Medium | spec had no wording for "no WebGL2 / 3D lost" (DESIGN §8 and quickstart V8 did) | Edge case added to `spec.md` |
| A2 | Medium | quickstart V8 tests "outside Bangkok", but the spec only covered "zone not loaded" | Edge case added to `spec.md`; `OUTSIDE_PLAN_AREA` notice added to `data-model.md` |
| A3 | Low | FR-052 assumptions list lacked "road assumed straight" and "neighbour openings on all sides", which research R4 and DESIGN §7.3 rely on | Added to FR-052 |
| A4 | Medium | FR-015 omitted the office > 10,000 m² road ≥ 12 m test (plan ข้อ 22) | Added to FR-015 |
| A5 | Medium | FR-015 not mapped to any story | Added to Story 3 "Covers" (T042 implements it) |
| A6 | Low | DESIGN §2 says the "Show what the law removes" toggle is part of the shared link; neither `data-model.md Scenario` nor `contracts/scenario-link.md` had a field | Added `Scenario.showRemoved` and link key `"g"` (optional, default true) |
| A7 | Info | plan.md listed A1–A4 as `/revisit 01b` follow-ups | Marked as applied in plan.md; Stage 5's file says to fix discrepancies in place |

## Left open (not contradictions; assigned to stories)

See `checklists/implementation-readiness.md` and the "Open requirement gaps" table in `tasks.md` (CHK005–010, CHK023–024, CHK027, CHK031).

## Constitution check

No task violates Principles I–VII: every rule task cites its clause (I), the strictest-wins cap and the "no unchecked Pass" rule have tests (II, G10), the geometry guarantees are property-tested (III), test tasks come first in every story (IV), the domain boundary is lint-enforced from Story 0 (V), there is one ticket per story (VI), and AI_USAGE.md is updated in Story 0 (VII).
