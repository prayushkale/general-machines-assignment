# Implementation Readiness Checklist: Bangkok Plot Feasibility Tool

**Purpose**: Unit tests for the requirements before Stage 6 code starts: spec completeness, domain source traceability, runtime/platform limits, accessibility.
**Created**: 2026-12-06 (Stage 5, PK-35)
**Feature**: [spec.md](../spec.md) · [plan.md](../plan.md) · [DESIGN.md](../../../DESIGN.md) · [tasks.md](../tasks.md)

> Ownership: `[x]` means a reviewer agrees the *requirement text* is good enough to build from. It says nothing about the code. `/speckit-implement` reads these markers but never edits them. Items marked **→ fixed** were resolved in place during the Stage 5 audit (see [analysis.md](../analysis.md)).

## Spec completeness

- [ ] CHK001 - Is the behaviour for a browser **without WebGL2**, and for a lost 3D context, stated in the spec and not only in DESIGN.md? [Gap, Spec §Edge Cases, DESIGN §8] **→ fixed** (edge case added)
- [ ] CHK002 - Is the message for a plot **outside Bangkok** (no zone data at all) different from the one for "a zone whose rules aren't loaded"? [Clarity, Spec §Edge Cases, quickstart V8] **→ fixed**
- [ ] CHK003 - Does FR-052's assumptions list include "road assumed straight" and "neighbour openings assumed on all sides (3 m)", which the envelope and low-rise setbacks rely on? [Consistency, Spec §FR-052, research R4, DESIGN §7.3] **→ fixed**
- [ ] CHK004 - Does FR-015 list the **office > 10,000 m² needs road ≥ 12 m** test from plan ข้อ 22? [Completeness, Spec §FR-015, plan.md follow-ups] **→ fixed**
- [ ] CHK005 - Is "use as much legal floor area as the rules allow" (FR-030) defined when the envelope, not the floor-area cap, binds first? [Clarity, Spec §FR-030, research R7]
- [ ] CHK006 - Are the three preset plots (benchmark, narrow road, non-rectangular) defined with their exact road width and building type? [Completeness, Spec §FR-002, contracts/site-data.md presets.json]
- [ ] CHK007 - Is the FR-035 EIA outcome fixed for this build (the trigger source is still in "Not yet verified")? [Ambiguity, Spec §FR-035, SOURCES §Not yet verified]
- [ ] CHK008 - Is the "Large plot, designs use only part of it" threshold measurable (">10 ha" is given as an example only)? [Measurability, Spec §Edge Cases, data-model `LARGE_PLOT_PARTIAL`]
- [ ] CHK009 - Is SC-010 (first use under 3 minutes) given a verification method, given that it cannot be automated? [Measurability, Spec §SC-010]
- [ ] CHK010 - Is there a requirement for what the stage shows **before** any plot exists, given that the default boot loads the Ratchadamri preset? [Consistency, DESIGN §8 Empty, data-model §5 Booting]

## Domain source traceability

- [ ] CHK011 - Does every numeric value in FR-011 to FR-017 name its clause, and does every clause appear in SOURCES.md's primary-law table? [Traceability, Spec §FR-011–017, SOURCES §Primary law]
- [ ] CHK012 - Are the low-rise setback values (BMA ข้อ 50, 54, 55) carried into the spec, or only into research R4? [Traceability, Spec §FR-020, research R4]
- [ ] CHK013 - Is the MR 33 clause for each rule unambiguous (ข้อ 2 roads, ข้อ 4 setback, ข้อ 5 FAR 10:1, ข้อ 6 land open space)? [Clarity, DOMAIN_PRIMER §Rules]
- [ ] CHK014 - Is the hotel "public building" classification (MR 55 ข้อ 1, BMA ข้อ 5(109)) traced to an archived page, not a secondary summary? [Traceability, Spec §FR-011]
- [ ] CHK015 - Are the editable modelling defaults (75 % efficiency, 45 m² unit, 30 m²/space…) labelled as assumptions with a source note, so they are never presented as law? [Clarity, Spec §Assumptions, data-model §Assumptions]
- [ ] CHK016 - Is the requirement that every citation resolves to an archived PDF page testable (file path + page)? [Measurability, Spec §SC-009, data-model §Citation, contract G9]
- [ ] CHK017 - Is the 2556 plan's in-force status recorded as an assumption with its evidence date? [Assumption, Spec §Assumptions, SOURCES #08]

## Runtime and platform limits

- [ ] CHK018 - Is the compute budget (≤ 50 ms p95 for a 100-corner plot with "Recommend one") consistent with SC-005's ~0.1 s target? [Consistency, contract G11, Spec §SC-005]
- [ ] CHK019 - Is the 2.5 MB gzipped limit for the initial site-data file stated as a requirement with a fallback (split file)? [Completeness, contracts/site-data.md, plan §Scale]
- [ ] CHK020 - Are the third-party runtime calls (basemap tiles, Photon search) limited to documented fair-use (debounce 300 ms, min 3 characters), with a failure message? [Completeness, plan §Auth/rate limits, DESIGN §7.2]
- [ ] CHK021 - Is "no runtime calls to BMA/Overpass" stated in a form that a test can enforce? [Measurability, plan §Constraints, contracts/site-data.md]
- [ ] CHK022 - Is the privacy rule for the building snapshot (allowed `outFields` only) testable on the committed files? [Measurability, contracts/site-data.md §Rules]
- [ ] CHK023 - Are the Cloudflare hosting limits that matter here (static assets only, 404 for unknown paths, file-size cap per asset) stated? [Gap, ADR-001, research R3]
- [ ] CHK024 - Is the plot corner limit (100) stated in user-facing terms, with a message when exceeded? [Gap, data-model `Scenario.plot`]
- [ ] CHK025 - Is the manual-only deploy (GitHub Environment approval) a stated requirement for Story 0's CI? [Completeness, constitution, CLAUDE.md §5, plan §Testing]

## Accessibility (DESIGN.md)

- [ ] CHK026 - Is a WCAG AA contrast target stated for all text tokens, including text on the 3D haze? [Completeness, DESIGN §3 measured contrast]
- [ ] CHK027 - Are keyboard paths defined for every action that is mouse-only by default (drawing corners, picking the road edge, orbiting)? [Gap, DESIGN §7.2, §7.4]
- [ ] CHK028 - Are focus trap, Esc and focus-return rules defined for both drawers? [Completeness, DESIGN §7.6]
- [ ] CHK029 - Does every state that colour alone signals (verdicts, Governs tag, red invalid outline) also have text or a glyph? [Clarity, DESIGN §7.3, §7.5, §8]
- [ ] CHK030 - Is `prefers-reduced-motion` behaviour defined for every animation in DESIGN §9? [Completeness, DESIGN §9]
- [ ] CHK031 - Are live-update announcements specified for screen readers when results change (e.g. a polite live region for the result line)? [Gap, Spec §FR-050, DESIGN §7.3]

## Notes

- Areas checked, as the Stage 5 file requires: spec completeness, domain source traceability, runtime/platform limits, accessibility.
- Open gaps (CHK005–010, CHK023–024, CHK027, CHK031) do not block Story 0. Each is assigned to the story that first meets it in [tasks.md](../tasks.md) (see "Open requirement gaps carried into stories").
