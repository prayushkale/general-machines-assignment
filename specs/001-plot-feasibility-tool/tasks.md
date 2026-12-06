---
description: "Story-sliced task list for the Bangkok Plot Feasibility Tool (Stage 5, PK-35)"
---

# Tasks: Bangkok Plot Feasibility Tool

**Input**: `specs/001-plot-feasibility-tool/` (spec.md, plan.md, data-model.md, contracts/, research.md, quickstart.md), `DESIGN.md`, `.specify/memory/constitution.md`, ADR 001–005.

**Organisation**: one **Story** = one Linear ticket = one branch = one session under 35 % context. Stories are vertical slices, each ending in something visible and tested. `[USn]` labels map tasks to the spec's user stories; `[P]` = can run in parallel (different files, no unfinished dependency).

**Tests**: required (Constitution IV, test-first). In every story the test tasks come first and must fail (RED) before the implementation tasks make them pass (GREEN).

**Field citations**: `data-model.md Entity.field` is the canonical source for every constraint. Tasks cite it and do not restate it.

**Deadline note**: the assignment is due 2026-12-07 13:43 UTC. Stories 0–4 are the **minimum viable product (MVP)**: preset plots, cited rules, envelope, three designs, checklists, in 3D. Stories 5–9 complete the brief. Stories 10–12 are stretch.

## Story map

| # | Linear | Story | Spec stories | Depends on | Gate it proves |
|---|---|---|---|---|---|
| 0 | PK-36 | Foundation: scaffold, CI, hosting config, empty app shell | — | — | quickstart commands exist and pass |
| 1 | PK-37 | Cited rules for the benchmark plot | US1 | 0 | G1 limits, G2 cap, G9 · V4 |
| 2 | PK-38 | The allowed space (envelope) in 3D | US1 | 1 | G6, G7 · US1-5 |
| 3 | PK-39 | Three concept designs, sized and shown | US2, US3 | 2 | G2 low-rise, G3, G4, G5 · V1 |
| 4 | PK-40 | A checklist for every design | US2 | 3 | G9 checklist, G10 · US2-2 |
| 5 | PK-41 | Real surrounding city and site data | US1 | 2 | US1-6 · manifest + privacy tests |
| 6 | PK-42 | Draw your own plot | US1 | 5 | G8 · V3 |
| 7 | PK-43 | Live what-if, assumptions and "Recommend one" | US3 | 4 | G11 · V2, V5 |
| 8 | PK-44 | Share an exact scenario | US4 | 7 | V6, V7 |
| 9 | PK-45 | Break suite, accessibility and performance | all | 1–8 | V8, V9, V10 · SC-008, SC-010 |
| 10 | PK-46 | *Stretch:* gazette evidence crops | US5 | 1 | US5-1 |
| 11 | PK-47 | *Stretch:* second zone ย.10 | US6 | 4 | US6-1 |
| 12 | PK-48 | *Stretch:* checklist export | US7 | 4 | US7-1 |
| 13 | PK-50 | *Stretch:* surrounding city for the whole พ.5 zone | US1 | 5 | FR-040 away from presets |
| 14 | PK-51 | *Stretch:* plot editing extras: snapping and mid-edge corners | US1 | 6 | FR-001 (nicer editing) |

Critical path: 0 → 1 → 2 → 3 → 4 → 7 → 8 → 9. Story 5 (site data) can start any time after Story 2; it needs **a human on a Thai-IP connection** for the data snapshot (contracts/site-data.md), or uses the OSM fallback.

---

## Story 0: Foundation, CI and empty app shell

**Goal**: a repo that installs, typechecks, lints (including the domain boundary), tests, builds and previews on Cloudflare locally, with the app shell, tokens and disclaimer on screen. Deploy is manual only.

**Depends on**: none. **UI states (DESIGN §8)**: Stage *Empty* card (static, no map yet), top bar, rail frame, footer disclaimer. **Domain citations**: none (no rules). **Covers**: FR-053, FR-055, plan §Technical Context, quickstart §Commands, ADR-001, ADR-003, ADR-004, research R3.

**Acceptance criteria**
1. `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and `pnpm e2e` all exit 0 on a clean clone.
2. `pnpm lint` fails when a file in `src/domain/` imports `react`, `maplibre-gl`, `three`, `terra-draw*`, `zustand*` or `src/{ui,map,state,data}/**`, or uses `window`, `document`, `fetch`, `Math.random`, `Date.now` or `new Date` (proved by a fixture file the lint test expects to fail).
3. `pnpm preview:cf` serves `dist/`; an unknown path returns 404 (`not_found_handling: "none"`).
4. GitHub Actions runs typecheck, lint, unit and e2e on every PR; deploy is a separate `workflow_dispatch` job behind a GitHub Environment that needs manual approval. Nothing deploys automatically.
5. The page shows the top bar, an empty rail, the stage's empty card and the always-visible disclaimer text from FR-053. All colours, type and spacing come from `src/styles/tokens.css`, generated from DESIGN.md §3–5.
6. `CLAUDE.md` §7 lists the real commands; `AI_USAGE.md` has entries for Stages 1–5; `.env.example` exists and states that the app needs no secrets.

- [x] T001 Scaffold Vite 8 + React 19 + TypeScript 6 (strict flags from plan §Technical Context), pnpm 11 `packageManager` pin, ESM only, in `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`
- [x] T002 [P] Add ESLint flat config with `typescript-eslint` `strictTypeChecked` and the domain-boundary rules (ADR-003) in `eslint.config.js`; add the failing fixture `tests/fixtures/lint/domain-violation.ts` and the test `tests/lint/domain-boundary.test.ts`
- [x] T003 [P] Configure Vitest 5 (node environment for `src/domain/**`, jsdom for `src/ui/**`), fast-check and `vitest bench` in `vitest.config.ts`; add `src/domain/index.ts` exporting an empty public API, plus a smoke test
- [x] T004 [P] Configure Playwright 1.65 (Chromium, against `vite preview`) in `playwright.config.ts`; add `tests/e2e/shell.spec.ts` (title, empty card, disclaimer visible)
- [x] T005 [P] Add `wrangler.jsonc` (assets only, `directory: "./dist"`, `not_found_handling: "none"`) and the `preview:cf` + `deploy` scripts (deploy prints a confirmation reminder) in `package.json`
- [x] T006 [P] Generate `src/styles/tokens.css` from DESIGN.md §3–5 (colour, type, space, radius, elevation tokens; Thai font stack) and `src/styles/global.css`
- [x] T007 Build the app shell layout from DESIGN.md §6 (top bar, 380 px rail, stage, dock slot, footer strip) with an `ErrorBoundary` around each panel in `src/ui/App.tsx`, `src/ui/ErrorBoundary.tsx`, `src/ui/Disclaimer.tsx`, `src/ui/*.module.css`
- [x] T008 [P] Add `.github/workflows/ci.yml` (install, typecheck, lint, test, build, e2e) and `.github/workflows/deploy.yml` (`workflow_dispatch` only, `environment: production` with required reviewers, `wrangler deploy`)
- [x] T009 [P] Add `.env.example` (no secrets needed; comment explains why), and update `.gitignore`
- [x] T010 Fill `CLAUDE.md` §7 with the real commands, and add Stage 1–5 audit entries to `AI_USAGE.md`

---

## Story 1: Cited rules for the benchmark plot

**Goal**: open the app, get the Ratchadamri preset, and see every legal limit as a cited row; click a row to read its clause, Thai sentence and source page. No map yet: the stage keeps its placeholder.

**Depends on**: Story 0. **UI states (DESIGN §8)**: Plot card *Default* (preset, collapsed summary); Cut List *Loading* (skeleton rows at boot) and *Default* (rows + Result line, Governs tag); Rule drawer *Default* and *Error* ("Source page not archived yet"); assumptions line always visible. **Covers**: US1-3, US1-4; FR-002 (preset data), FR-004, FR-010–FR-013, FR-014 (street-line height value), FR-017, FR-018, FR-019, FR-052, FR-053, FR-055; SC-001 (limits), SC-002 (30,000 m² cap), SC-009.

**Domain citations**: Bangkok Comprehensive Plan B.E. 2556 ข้อ 4 (floor area counts every floor), ข้อ 22 para 3(1) (พ.5 FAR 10:1, OSR 3 %), ข้อ 51–57 (FAR bonus, To settle); MR 33 ข้อ 2 (23 m / 10,000 m² classes, road ≥ 10 m / ≥ 18 m, frontage ≥ 12 m, 30,000 m² cap), ข้อ 4 (6 m setback), ข้อ 5 (FAR ≤ 10:1), ข้อ 6 (land open space 30 % / 10 %); BMA Ordinance B.E. 2544 ข้อ 49 (height plane), ข้อ 52 (open space), ข้อ 5(109) + MR 55 ข้อ 1 (hotel is a public building); Building Control Act B.E. 2522 ss. 9–10 (strictest wins). Sources 03–07 in `docs/research/domain/SOURCES.md`.

**Acceptance criteria**
1. On first load the Ratchadamri preset (6,400 m², zone พ.5, 30 m road, hotel with retail below) shows: maximum floor area 64,000 m² (FAR 10:1), open space ≥ 1,920 m², permeable green ≥ 960 m², a 6 m setback on all boundaries, and 72 m height at the street-side setback line.
2. Plot area shows in m² and in rai-ngan-wah (6,400 m² = 4 rai 0 ngan 0 wah).
3. With the road stepper at 12 m, the floor-area cap row reads 30,000 m², is tagged **Governs**, and cites MR 33 ข้อ 2.
4. Opening any rule row shows the plain-English meaning, the clause reference, the original Thai sentence and a link to the archived source document at that page.
5. Every limit row has at least one citation that resolves in the source registry (test G9 fails the build otherwise).
6. The FAR bonus appears as a To settle row explaining the conflict with MR 33's 10:1 cap.
7. The assumptions list (FR-052) and the disclaimer (FR-053) are always visible.

- [x] T011 [P] [US1] RED: write contract test G1 (limits part) and G2 (30,000 m² cap at W = 12) in `src/domain/evaluate.test.ts`
- [x] T012 [P] [US1] RED: write G9 (every `LimitRow` citation resolves in `SOURCES`; every `Citation.page` maps to an archived PDF) in `src/domain/rules/sources.test.ts`
- [x] T013 [P] [US1] RED: unit tests for local projection, CCW normalisation, area and rai-ngan-wah (`data-model.md PlotMetrics.areaRaiNganWah`) in `src/domain/geometry/projection.test.ts`, `src/domain/geometry/polygon.test.ts`
- [x] T014 [US1] Implement `SourceDoc` registry mirroring SOURCES.md 03–07 (`data-model.md SourceDoc.id`, `SourceDoc.archivePath`) in `src/domain/rules/sources.ts`
- [x] T015 [US1] Implement rule types `Rule`, `Citation`, `ZoneRules`, `UseTest` (`data-model.md Rule.status`, `Rule.citations` ≥ 1, `Citation.page`) in `src/domain/rules/types.ts`
- [x] T016 [US1] Enter the พ.5 + MR 33 + BMA rule rows with Thai sentences and pages copied from the archived PDFs in `src/domain/rules/data/pa5.ts`
- [x] T017 [US1] Implement projection (research R11), polygon area, CCW, simplicity check and rai-ngan-wah in `src/domain/geometry/projection.ts`, `src/domain/geometry/polygon.ts`
- [x] T018 [US1] Implement building class, road and frontage tests and governing-cap selection (min over caps, with rule id) in `src/domain/rules/limits.ts`
- [x] T019 [US1] Implement the `Scenario` type and defaults (`data-model.md Scenario.plot`, `Scenario.frontageEdge`, `Scenario.roadWidthM`, `Scenario.roadWidthSource`, `Scenario.buildingType`, `Scenario.nearStation`) and `Assumptions` defaults in `src/domain/scenario/scenario.ts`, `src/domain/scenario/assumptions.ts`
- [x] T020 [US1] Implement `evaluate()` returning `status`, `plot`, `zone`, `limits` and `notices` (`FAR_BONUS_OFF`, `ONE_ROAD_ONLY`) per `contracts/domain-api.md`; designs are added in Story 3, in `src/domain/evaluate.ts`, `src/domain/index.ts`
- [x] T021 [P] [US1] Add the three preset plots (Ratchadamri benchmark, a narrow-road plot, an L-shaped plot) per `contracts/site-data.md` presets.json in `src/data/presets.json`
- [x] T022 [US1] Implement the zustand vanilla store with rAF-coalesced `evaluate` (research R10) and `lastValid` kept on invalid in `src/state/store.ts`, `src/state/scheduler.ts`
- [x] T023 [US1] Build the Plot card (preset select, area, zone chip, road stepper `[−] W m [+]` in whole metres, station Yes/No, building-type radios) per DESIGN §7.2 in `src/ui/PlotCard.tsx`
- [x] T024 [US1] Build The Cuts list (cut, test and To settle rows in the DESIGN §7.3 order, Governs tag, Result line) in `src/ui/CutList.tsx`
- [x] T025 [US1] Build the Rule drawer (focus trap, Esc, focus return; source link; "Source page not archived yet" fallback) per DESIGN §7.6 in `src/ui/RuleDrawer.tsx`
- [x] T026 [P] [US1] Build the always-visible assumptions line per FR-052 and DESIGN §7.3 in `src/ui/AssumptionsLine.tsx`
- [x] T027 [US1] E2E: V1 (limits part) and V4 (FAR rule drawer) in `tests/e2e/rules.spec.ts`

---

## Story 2: The allowed space (envelope) in 3D

**Goal**: the preset plot sits on a basemap in 3D with the translucent envelope (footprint inset by setbacks, top sloped by the height plane), height callouts, and the "what the law removes" ghost. The map code is loaded after the first result.

**Depends on**: Story 1. **UI states (DESIGN §8)**: Stage *Default* (plot + envelope on plain haze ground), *Error* (no WebGL2; context lost), Cut List *Error* "Setbacks leave no buildable area" with the empty inset drawn; Plan|3D control; carve sequence with `prefers-reduced-motion`. **Covers**: US1-5; FR-014, FR-020, FR-021, FR-022; Edge cases: setbacks consume the plot, concave/short edges, no WebGL2. ADR-002, ADR-005, research R4, R11.

**Domain citations**: MR 33 ข้อ 4 (6 m on all sides, high class); BMA ข้อ 49 (height ≤ 2 × distance to the far side of the road), ข้อ 50 (low-rise road setback), ข้อ 54 (3 m openings to neighbours), ข้อ 55 (clear space); MR 55 ข้อ 44 (cross-check of the height plane).

**Acceptance criteria**
1. For the Ratchadamri preset the envelope is inset 6 m on all sides and reads "72 m at the street-side line" and its back-line height (208 m on SB's plot).
2. For the L-shaped preset the envelope footprint follows the L, inset by the setbacks, and its top follows the sloped height limit from the road; no spikes or artefacts on concave corners or short edges.
3. Fixture G6: the L-plot gives 384 m² with 6 m on all sides and 416 m² with 2 m on the x = 20 edge; the point (17.5, 20.5) is excluded.
4. The envelope result does not change with corner order (CW/CCW), start corner, translation or rotation (G7).
5. A plot too small for its setbacks shows "Setbacks leave no buildable area" and draws the empty inset.
6. Without WebGL2 (or after the 3D context is lost) the stage shows "3D isn't available in this browser. Results are still shown." and the rail keeps working.
7. The map chunk (MapLibre, Three) loads after the Cut List has rendered.

- [x] T028 [P] [US1] RED: G6 L-plot fixture and per-edge setback tests (high and low class, research R4) in `src/domain/geometry/setback.test.ts`; add the shared fixture in `tests/fixtures/plots.ts`
- [x] T029 [P] [US1] RED: sky-plane tests (72 m at the street line for W = 30 with a 6 m setback; `data-model.md Envelope.streetLineHeightM`) and G7 invariance property in `src/domain/geometry/envelope.test.ts`
- [x] T030 [US1] Implement per-edge setbacks with clipper2-ts (max offset per edge, multi-part or empty result) in `src/domain/geometry/setback.ts`
- [x] T031 [US1] Implement the sky plane and the envelope (`data-model.md Envelope.insetPolygon`, `Envelope.plane`, `Envelope.class`) in `src/domain/geometry/skyPlane.ts`, `src/domain/geometry/envelope.ts`
- [x] T032 [US1] Implement the envelope mesh (earcut top + walls) in `src/domain/geometry/envelopeMesh.ts`; add the envelope and `NO_BUILDABLE_AREA` to `evaluate()` in `src/domain/evaluate.ts`
- [x] T033 [US1] Set up MapLibre (OpenFreeMap basemap, Plan|3D camera, recentre) with a WebGL2 check and context-lost handling in `src/map/maplibre.ts`
- [x] T034 [US1] Draw the envelope, plot outline and red hatched "removed air" ghost (toggle, default ON) in a Three.js custom layer, with DPR ≤ 2 and rendering paused while the tab is hidden, in `src/map/threeLayer.ts`
- [x] T035 [US1] Add stage overlays: height callouts, road-name label, north arrow, Plan|3D control, carve sequence (respects `prefers-reduced-motion`) per DESIGN §2, §7.4 in `src/ui/StageOverlays.tsx`
- [x] T036 [US1] Lazy-load the map chunk after the first result (`import()` in `src/ui/Stage.tsx`) and wrap the stage in its own error boundary in `src/ui/App.tsx`
- [x] T037 [US1] E2E: L-plot envelope visible, no-buildable-area message, no-WebGL2 message (launch flag) in `tests/e2e/envelope.spec.ts`

*Story 2 build notes (PK-38):* the map chunk is loaded with `import()` from `src/ui/Stage.tsx` (not `main.tsx`): the effect runs after the rail commits, which is what AC7 asks. The no-buildable-area case is not reachable from a preset until drawing (Story 6), so AC5 is covered by domain and UI tests, not E2E. No-WebGL2 is stubbed with an init script rather than a launch flag. The carve is simplified: the envelope top shears down from the full block of air; per-rule face highlighting and leader lines (DESIGN §2) are not in this story's tasks. Correction to TECH_RESEARCH §4.3: Mercator coordinates need `defaultProjectionData.mainMatrix`, not `modelViewProjectionMatrix`. *Stage 8 fixes:* (D1) the Ratchadamri preset was centred on the research probe point and sat across Rama I / Phloen Chit; it is now an approximate location placed from OpenStreetMap carriageway nodes: turned 8.9° to match Ratchadamri Rd, frontage 15 m east of the road centre (30 m right-of-way), about 45 m north of Phloen Chit, as in SB's screenshot (`src/state/presets.test.ts`). (D3) the sticky Result line could not stick until the Cut List scrolled into view; its wrapper is now `display: contents`. (D2, D4) stage callouts go through `src/ui/chipLayout.ts`: kept inside the stage, flipped left away from the edge and controls, nudged off each other. *Stage 9 fixes:* when MR 33 allows the high class but its 6 m inset is empty, the envelope falls back to the low class if that leaves area (only both empty gives `NO_BUILDABLE_AREA`); the Result line then reads "0 m²" with the reason, in its own red-wash notice rather than the out-of-date stripe; tests were strengthened (no-spike distance, notch, corner count; cap, monotonicity, roof-area and random-plot G7 properties; 0.5 m edge, collinear-midpoint and U-notch fixtures). After a fallback the rules table shows the low-rise rows too, and the Building class row says the 6 m setbacks leave no area; the road-and-frontage row still reports the raw MR 33 ข้อ 2 test. Stage: a "could not load + Reload" state (failed chunk, map init error, or 15 s timeout), a "Loading surrounding city…" chip, and a lost-context pause that comes back on its own when the context is restored; map errors are always logged and repeated tile errors show the city-failed chip. The store records the input with each result, so a preset switch never draws the old envelope at the new plot, and the carve starts on its first drawn frame. The hatched ghost covers only the air the law removes (`src/map/ghost.ts`, earcut, correct for concave plots); an empty plot is hatched with a dashed outline; lines use real pixel widths (plot 2 px, road 4 px dashed, envelope 1.5 px). Not done: sky-plane slope ticks (need a texture or shader on the sloped faces). Low-rise callout copy "Under 23 m (low-rise rules)" is not in DESIGN; it follows the spec wording. Security: `public/_headers` sets a CSP for the page (OpenFreeMap is the only third-party host) plus nosniff and Referrer-Policy; `pnpm-workspace.yaml` sets a strict 1-day `minimumReleaseAge` (7 days rejected 38 locked entries on 2026-12-06; raise it later).

---

## Story 3: Three concept designs, sized and shown

**Goal**: Slab, Podium + tower and Stepped terraces appear in the dock and in 3D inside the envelope, each using as much legal floor area as it can, with parking in basements first, then podium floors. A typology that can't fit still shows, marked failing.

**Depends on**: Story 2. **UI states (DESIGN §8)**: Design dock *Default* (3 cards), *Loading* (card skeletons at boot), *Empty* ("Designs appear once the plot and road are set"), *Error* (failing card with reason; "No design fits these rules. Each card says why."); Compare table; 3D massings coloured by use with labels. **Covers**: US2-1, US2-3, US2-4, US2-5, US3-2; FR-012, FR-015, FR-016, FR-030, FR-031, FR-031a, FR-032, FR-033, FR-036; SC-002 (8 m road), SC-003, SC-004. Research R7, R8, R9.

**Domain citations**: BMA ข้อ 84 (parking rates per use), ข้อ 85 (mixed uses, round up), ข้อ 84(16) (> 2,000 m²: at least 1 per 120 m²); Plan ข้อ 4 and ข้อ 54 (parking counts as floor area); Plan ข้อ 22 (use-in-zone road tests as caps: hotel > 80 rooms → road ≥ 12 m, retail > 10,000 m² → road ≥ 16 m, office > 10,000 m² → road ≥ 12 m, station exemption); MR 33 ข้อ 2, 4, 6; BMA ข้อ 50, 52, 54.

**Acceptance criteria**
1. On the Ratchadamri preset three designs appear as massings coloured by use, each labelled with floor count and height, with a comparison of total floor area, FAR used, floors, height, units or rooms, parking required vs provided, parking levels, and open space (m² and % of plot).
2. Each design's floors, parking levels included, sum to its reported total floor area within 1 m² for all presets × 5 building types and ≥ 20 random plots (G3).
3. Every design marked feasible lies inside the envelope (each floor inside the inset polygon, every floor-top vertex under the sky plane) and meets open space and parking minimums (G4); any design ≥ 23 m or ≥ 10,000 m² is checked against the 6 m inset (G5).
4. Parking goes into basements first (default 2 levels, footprint inside the 6 m inset) and the rest onto podium parking floors drawn in 3D that count toward height and floor area.
5. With the road at 8 m, no design is ≥ 23 m tall or ≥ 10,000 m², and the designs use the low-rise setbacks.
6. A typology that cannot fit is listed as failing with its reason, never hidden.
7. Selecting a design card shows that design in 3D inside the translucent envelope.

- [x] T038 [P] [US2] RED: parking rate tests (condo, hotel steps, office, retail, ข้อ 85 rounding, ข้อ 84(16) floor) in `src/domain/rules/parking.test.ts`
- [x] T039 [P] [US2] RED: G3, G4 and G5 property tests over presets × 5 types + ≥ 20 random simple plots (fast-check star- and L-shaped generators) in `src/domain/design/solve.test.ts`, `tests/fixtures/randomPlots.ts`
- [x] T040 [P] [US2] RED: G2 low-rise case (W = 8 → no design ≥ 23 m or ≥ 10,000 m²) in `src/domain/evaluate.test.ts`
- [x] T041 [US2] Implement parking requirements in `src/domain/rules/parking.ts`
- [x] T042 [US2] Implement use-in-zone tests as caps (research R9; `data-model.md UseTest.minRoadM`, `UseTest.stationExempt`) in `src/domain/rules/limits.ts`
- [x] T043 [US2] Implement the use stack per building type (podium uses, primary use, mixed split; `data-model.md Assumptions.podiumFloors`, `Assumptions.mixedSplit`) in `src/domain/design/stack.ts`
- [x] T044 [US2] Implement the Slab, Podium + tower and Stepped generators (research R7; slab depth 20 m, tower plate ≤ 40 % of the buildable area) in `src/domain/design/slab.ts`, `src/domain/design/podiumTower.ts`, `src/domain/design/stepped.ts`
- [x] T045 [US2] Implement the solver: floor-area/parking fixed point (research R8), basements first (`data-model.md Assumptions.basementLevels`, `Assumptions.parkingM2PerSpace`), then podium parking, open space and permeable checks, `feasible` + `failReason`; `totalGfaM2` defined as the sum of floors (`data-model.md Design.totalGfaM2`) in `src/domain/design/solve.ts`
- [x] T046 [US2] Add the three designs to `evaluate()` (`designs: [Design, Design, Design]`, `data-model.md Scenario.selectedDesign`) in `src/domain/evaluate.ts`
- [x] T047 [US2] Build the design dock (3 cards, SVG mini-axonometric glyph from the real massing, figures, failing card with reason, all-fail headline) and the Compare table (FLIP expand) per DESIGN §7.5 in `src/ui/DesignDock.tsx`, `src/ui/CompareTable.tsx`
- [x] T048 [US2] Draw the selected design's floors as massings coloured by use, with labels, inside the envelope in `src/map/threeLayer.ts`
- [x] T049 [US2] E2E: V1 (three designs + figures), select a design → 3D, failing card visible on the small preset in `tests/e2e/designs.spec.ts`

*Story 3 build notes (PK-39):* parking floor area counts toward the floor-area cap, basements included (plan ข้อ 4, ข้อ 54); the ข้อ 84(16) large-building test reads the floor area of the uses (parking excluded). Use-in-zone caps (ข้อ 22 para 2(8)–(10)) apply to the use's gross floor area, which is stricter than "business floor area". Basements sit inside the 6 m inset for both classes (AC4), trimmed to leave the permeable ground uncovered, or kept under the building if that is not enough; the last basement level is only as large as its spaces need. Open space is the plot minus above-ground coverage; permeable ground is the plot minus all coverage, basements included. **Change to R8:** plain iteration overshot badly (Ratchadamri condo: 1,100 spaces for 510 required), so the solver bisects for the smallest space count that works; whole parking floors still round up (by up to about 2.5 floors' worth, tested). A design whose primary use gets no floors fails ("No room is left for hotel rooms above the podium and parking."), e.g. Podium + tower and Stepped for hotel-retail on an 8 m road, where a full-plot retail podium's parking takes the whole low-rise cap. "Recommend one" is stacked as Mixed until Story 7. A feasible design is drawn inside the envelope it was sized against; a failing one keeps the rules table's envelope. Not done: parking stall stripes, the basement section view, FLIP (the table fades in instead), dock card skeletons (`evaluate` runs synchronously at boot, so there is no loading state), the out-of-date stripe on the dock. Story 2's callout-layout E2E now expects 4 chips (the design label is the 4th). Stage 8 defect D5: below 768 px the stacked dock sat over the 52svh stage, hiding the massing and the Plan|3D control; the dock now follows the 3D view as a list (E2E "375 px: the dock is a list below the 3D view"). The stage section also resets `place-items`, because browsers apply `justify-items` in block layout and it shrank the 3D view to zero width.

---

## Story 4: A checklist for every design

**Goal**: each design gets a checklist with one verdict per applicable rule (Pass, Fail with the numeric gap, To settle with both readings, Checked later on drawings), shown as a verdict bar on the card and in a drawer, fails first.

**Depends on**: Story 3. **UI states (DESIGN §8)**: Checklist drawer *Default* (grouped Fail → To settle → Pass → On drawings, floor stack table with a total row) and *Error* (out-of-date stripe); dock verdict bar. **Covers**: US2-2; FR-034, FR-035; SC-009 (checklist rows). Contract G9 (checklist part), G10.

**Domain citations**: every rule used in Stories 1–3 (each checklist row carries its rule's citations), plus "Checked later, on drawings" rows for fire, accessibility and energy code, and the EIA trigger listed as a known gap (SOURCES §Not yet verified, FR-035).

**Acceptance criteria**
1. Opening a design's checklist shows every applicable rule with exactly one verdict: Pass, Fail (with the numeric gap, e.g. "needs road ≥ 18 m, have 12 m"), To settle (both readings shown, the stricter applied), or Checked later, on drawings.
2. No checklist item shows Pass unless it was evaluated numerically (G10).
3. Every checklist item has at least one citation that resolves in the source registry (G9).
4. The drawer groups rows Fail → To settle → Pass → On drawings and lists the floor stack with a total row equal to the reported total floor area.
5. Each dock card shows a verdict bar with counts for the four verdicts.
6. Fire, accessibility and energy code appear as Checked later, on drawings; the EIA appears as a known gap, not as Pass.

- [x] T050 [P] [US2] RED: G10 per rule and G9 for `ChecklistItem` (`data-model.md ChecklistItem.verdict`, `ChecklistItem.gap`, `ChecklistItem.readings`) in `src/domain/checklist/checklist.test.ts`
- [x] T051 [US2] Implement checklist verdicts and gap text for every rule, plus checked-later rows and the EIA gap row, in `src/domain/checklist/checklist.ts`; attach to each design in `src/domain/design/solve.ts`
- [x] T052 [US2] Build the Checklist drawer (grouped rows, floor stack table, out-of-date stripe) per DESIGN §7.6 in `src/ui/ChecklistDrawer.tsx`
- [x] T053 [US2] Add the segmented verdict bar (glyph + count per verdict, not colour alone) to dock cards in `src/ui/VerdictBar.tsx`, `src/ui/DesignDock.tsx`
- [x] T054 [US2] E2E: open each checklist on the Ratchadamri preset; with the road at 12 m, a Fail row shows the gap text, in `tests/e2e/checklist.spec.ts`

*Story 4 build notes (PK-40):* rows are keyed (`ChecklistKey`), not `RuleId`: parking, the three ข้อ 22 use tests and the checked-later rows are not limit rules. Pass and Fail rows carry `op`, `permitted`, `proposed` and `unit`, and the verdict is that comparison (G10 checks it holds exactly when the row says Pass). Setback is measured as floor area outside the setback line (every floor, basements included); the height plane is checked at every floor corner. High-class designs get Road width and Frontage rows (MR 33 ข้อ 2; over 30,000 m² needs ≥ 18 m); low-class designs get "Under 23 m". **Decisions (user, 2026-12-06):** (1) fire, accessibility and energy cite the archived Building Control Act, มาตรา 8 para 1(4) and 1(6) (PDF p. 4) and มาตรา 39 ทวิ para 1(6) (p. 12), verbatim; the detailed codes are not archived. (2) The EIA is a `checked-later` row with `knownGap: true` and a "Known gap" tag, so the bar keeps four counts. (3) **Change to T054:** Ratchadamri at 12 m has no Fail (the solver already caps floor area at 30,000 m²), so the Fail-with-gap E2E uses the narrow soi, Mixed use, 8 m (Slab short of parking); Ratchadamri 12 m stays as the all-open check. The "needs road ≥ 18 m, have 12 m" gap is unit-tested by re-checking a 64,000 m² design against a 12 m road. A use over its ข้อ 22 threshold on a narrow road that only the station exempts is *Checked later*, not Pass: the station is the user's tick box until Story 5 measures the 500 m. The drawer's Esc/Tab handling moved into `src/ui/useDrawerKeys.ts`, shared with the Rule drawer. The checklist E2E was written after the UI (unit tests were RED first). **Stage 9 review fixes (user-approved, 2026-12-06):** (4) a failing design always shows a Fail. When the solver rejects a design for a reason no measured row shows (for example "No room is left for offices above the podium and parking", or "No floor fits"), a `fits` Fail row carries that reason. It is the one non-numeric Fail; G10 only forbids an unmeasured Pass. (5) The EIA row cites only มาตรา 39 ทวิ para 1(6). (6) A failing card's verdict bar leads with "✕ N fail", and the card's accessible name includes the counts. (7) The out-of-date drawer keeps full contrast under the stripe, no longer dimmed. The Cut List's dimming predates Story 4 and is logged as a separate bug.

---

## Story 5: Real surrounding city and site data

**Goal**: the plot sits among the real buildings and roads (about 500 m around), with buildings inside the plot hidden and a counter of measured versus estimated heights. The zone, road and station data snapshot is committed and checked.

**Depends on**: Story 2. **Human step**: `pnpm snapshot` must run on a Thai-IP connection (VPN); if that fails, the scripts use the OSM/KNS fallback and the manifest records it (contracts/site-data.md). **UI states (DESIGN §8)**: Stage *Loading* ("Loading surrounding city…", city fades in 200 ms, no blocking loader) and *Error* ("The surrounding city could not load; plot and results still work."); footer counter. **Covers**: US1-6; FR-040, FR-041, FR-042; data for FR-005, FR-007, FR-008; Edge case: site data unavailable. Research R5, R6.

**Domain citations**: none new (site data is context, not law). Data sources: BMA City Planning GIS `comprehensiveplan_2556/MapServer/8` (zones), BMA buildings (`BL_NSTOREY`), OSM (fallback); privacy rule in contracts/site-data.md.

**Acceptance criteria**
1. Around the Ratchadamri preset the 3D view shows real buildings and roads within about 500 m, with road names labelled near the plot.
2. Existing buildings inside the plot outline are hidden.
3. Buildings without a known height get an estimate (3 storeys × 3.5 m), and the footer counter states how many heights come from map data versus estimates.
4. If a data file is missing, fails its schema check, or the plot is outside the data's extent, the plot, envelope and designs still work on plain ground with the "could not load" notice.
5. A unit test re-checks every `manifest.json` sha256, and a test fails if any committed building feature has a field other than the allowed ones (privacy).
6. The initial site-data file is ≤ 2.5 MB gzipped (otherwise split).

- [x] T055 [P] [US1] RED: manifest sha256 test and privacy (allowed properties only) test over `public/data/*` in `src/data/manifest.test.ts`
- [x] T056 [P] [US1] RED: Valibot schema tests for each data file (`data-model.md` §4 `Building.heightSource`, `Road.laneSource`) in `src/data/schemas.test.ts`
- [x] T057 [US1] Write the snapshot scripts (BMA ArcGIS with `outFields` whitelist, EPSG:32647 → WGS84 at 7 decimals, OSM fallback, height estimates per research R6, manifest) in `scripts/snapshot/*.ts`; add `pnpm snapshot`. *The R5 right-of-way estimate moved to T066 (Stage 9 review): the snapshot stores OSM `lanes` only; the lanes → width estimate is made when the edge is prefilled.*
- [x] T058 [US1] Run the snapshot (human on Thai IP, or fallback) and commit `public/data/*.geojson` + `public/data/manifest.json`
- [x] T059 [US1] Implement the data loaders (fetch + Valibot, Thai-digit zone codes normalised to Arabic digits; failure → `SITE_DATA_UNAVAILABLE`) in `src/data/loaders.ts`, `src/data/schemas.ts`
- [x] T060 [US1] Draw site buildings (fill-extrusion, `promoteId`, hide inside the plot), roads and road-name labels in `src/map/siteLayers.ts`
- [x] T061 [US1] Add the measured-vs-estimated counter and the loading/error chips in `src/ui/SiteStatus.tsx`
- [x] T062 [US1] E2E: city loads around the preset; with the data route blocked, results still show with the notice, in `tests/e2e/site.spec.ts`

*Story 5 build notes (PK-41):* **Decisions (user, 2026-12-06):** (1) the snapshot ran on the user's Thai VPN: zones, stations and buildings are official BMA data. (2) The first extent is the box around the three presets + 600 m (100.52408–100.54684 E, 13.72225–13.75111 N), not the whole พ.5 zone; `pnpm snapshot -- --extent pa5` widens it later (Story 13, PK-50). (3) Valibot 1.6 added (research R2). Snapshot 2026-12-06: 574 zone polygons city-wide (2.93 MB, 1.03 MB gz, loaded only from Story 6 on), 186 station buffers, 12,472 buildings (10,439 BMA storeys, 374 OSM heights, 1,659 estimated; 0.98 MB gz), 2,765 OSM road ways (0.13 MB gz). Initial site data 1.11 MB gz, under the 2.5 MB kill line (AC6). The zone map independently puts the benchmark in พ.5, FAR 10, OSR 3 (unit test). **Changes to the contract:** the server reprojects to WGS84 (`outSR=4326`) instead of the script converting from EPSG:32647 (same datum, simpler); roads come from OSM only (names in English and Thai, `lanes`), as TECH_RESEARCH §1 chose (BMA `RC_LANE` is not merged in); ids are renumbered 1…N; buildings and roads carry a GeoJSON `bbox` (the data's extent). There is no KNS zone fallback: zones and stations need the Thai IP; only buildings fall back to OSM. OSM multipolygon building relations are skipped (BMA covers the big ones). A building is hidden when at least half its footprint is on the plot (Ratchadamri hides 1, narrow soi 2, L-shaped 25). "Could not load" now means our site data failed or the plot is outside it; a failed basemap alone only gives plain haze ground (the Story 2 chip test was updated). Road-name labels need the basemap's glyphs, so the haze fallback has none. The privacy word check looks for UPPER_CASE keys, not words (an OSM road is named "Soi No.4 Houses"). `public/data/` is in `.prettierignore` so the hashed files are never reformatted. **Review change (user, 2026-12-06):** neighbours are drawn at 50 % opacity (`NEIGHBOUR_OPACITY`), so tall real buildings in front of the plot no longer hide the envelope and the selected design. Fog from 350 m and the separate roof colour (DESIGN §10) moved to Story 9 (T093). **Stage 8 fix (user, 2026-12-06):** at 375 px the "could not load" chip covered Plan|3D and recentre (the chip had no width limit and shared their row). The chip and the design note now stack in one top-left column (`.topLeft`) inside a shared top row (`.topBar`) with the controls, so a long notice wraps instead; callout keep-outs include that column and are measured with `getBoundingClientRect` against the stage. E2E: "375 px: the could-not-load notice leaves Plan|3D and recentre usable…" in `tests/e2e/site.spec.ts`. **Stage 9 review fixes (user: "fix all", 2026-12-06):** the snapshot script now refuses a bad snapshot (ArcGIS answer without `features`, repeated page, > 500 pages, Overpass `remark`, empty layer, empty พ.5 extent), never follows redirects, waits longer than Overpass's own 180 s limit, and names BMA in the manifest only when BMA footprints were used (otherwise a loud warning); it no longer requests the unused `BL_TYPE`/`BL_ACT_CODE`, and the BMA/OSM height match uses a centroid that counts a closed ring's first point once. The pure parts moved to `transform.ts` with tests. App: the site load times out after 30 s and is cancelled on unmount; a loader rejection or an error while placing the city becomes "could not load" instead of a stuck chip or a crashed app; the data extent is the overlap of both files' `bbox`; a plot without 500 m of data around it gets its own notice ("does not reach this plot", `SITE_OUT_OF_EXTENT`) instead of "could not load"; the chip is one `role="status"` live region, so the failure is announced; the footer counter keeps its line while loading ("Neighbour heights: loading…") so the 3D view no longer shrinks when the city arrives; the schemas reject infinite or > 1,000 m heights and out-of-range coordinates. Map: road names fall back to the Thai name (the OpenFreeMap font has Thai glyphs), labels sit under the envelope, new data is pushed with `setData`, and a city-drawing error is logged without stopping the basemap. `src/map/siteLayers.test.ts` (in the `ui` Vitest project) now covers labels, the hidden-building filter and redraws.

---

## Story 6: Draw your own plot

**Goal**: search a place, click corners to draw any simple plot, drag corners, pick the road edge, confirm the detected zone and prefilled road width; bad shapes explain themselves and the last valid result stays, marked out of date.

**Depends on**: Story 5 (zone, road and station data). **UI states (DESIGN §8)**: Stage *Empty* ("Click the corners of your plot. Or start from a preset." + 3 preset buttons); Plot card *Loading* ("Searching…" status line; "Reading zone…"), *Empty* ("No plot yet"), *Error* (crossing edges red dash; < 3 corners; zone not loaded; road unknown, red outline); Cut List *Out of date* stripe; survey-peg corner handles. **Covers**: US1-1, US1-2; FR-001, FR-003, FR-005, FR-006, FR-007, FR-008, FR-054; Edge cases: crossing edges, < 3 corners or zero area, road width unknown, zone not loaded, outside Bangkok. Contract G8. *(The corner-plot notice was listed here but is delivered by Story 9, T083: removed in the Stage 9 review, 2026-12-06.)*

**Domain citations**: plan ข้อ 7(4) (zone colours); "road width" = right-of-way (เขตทาง) per BMA Ordinance definitions (Source 06); station 500 m relaxation per plan ข้อ 22.

**Acceptance criteria**
1. Clicking 3 or more corner points and closing the shape draws the plot, shows its area in m² and rai-ngan-wah, and corners can be dragged to correct it.
2. After drawing, the tool shows the detected zone (with an override control) and a suggested road-facing edge with a prefilled right-of-way width and a note on its source; the user can pick another edge and edit the width with −/+.
3. Searching a place name (e.g. "Silom") moves the map; if search fails, "Search unavailable, use a preset or pan the map" shows.
4. Crossing edges show the outline in red with "Plot edges cross; drag a corner to fix"; the last valid result stays, marked "Out of date: fix the plot to update".
5. Fewer than 3 corners: Confirm is disabled with "Add at least 3 corners".
6. Unknown road width: the field is empty and required; results wait for it.
7. A plot in a zone without loaded rules shows "This zone's rules aren't loaded; showing พ.5 rules as a what-if."; outside Bangkok shows the outside-Bangkok what-if wording.
8. Random junk input to `evaluate()` returns `status: "invalid"` with a coded issue and never throws (G8).

- [x] T063 [P] [US1] RED: G8 property test (random junk scenarios → coded `InputIssue`, no throw; `data-model.md Scenario.plot` 3–100 corners, simple, area > 0) in `src/domain/evaluate.invalid.test.ts`
- [x] T064 [P] [US1] RED: zone detection (point in polygon), nearest-road edge suggestion and station prefill tests in `src/data/siteQueries.test.ts`
- [x] T065 [US1] Implement input validation issues (`PLOT_TOO_FEW_CORNERS`, `PLOT_ZERO_AREA`, `PLOT_SELF_INTERSECTS`, `ROAD_WIDTH_MISSING`) and notices (`ZONE_WHATIF`, `OUTSIDE_PLAN_AREA`) in `src/domain/scenario/validate.ts`, `src/domain/evaluate.ts`
- [x] T066 [US1] Implement zone detection, frontage suggestion, right-of-way prefill (including the research R5 estimate from the road's `lanes`, moved here from T057) with source note (`data-model.md Scenario.roadWidthSource`, `Scenario.zoneOverride`) and station prefill in `src/data/siteQueries.ts`
- [x] T067 [US1] Build plot drawing in-house on MapLibre (no Terra Draw, ADR-002 amendment): click to add corners, survey-peg handles, corner drag and edge pick in `src/map/draw.ts`
- [x] T068 [US1] Add Photon place search (debounce 300 ms, min 3 characters, failure message) to the Plot card in `src/ui/PlaceSearch.tsx`, `src/ui/PlotCard.tsx`
- [x] T069 [US1] Add the stage empty card, the plot-card error states and the out-of-date stripe on the Cut List and Checklist drawer in `src/ui/EmptyStage.tsx`, `src/ui/PlotCard.tsx`, `src/ui/CutList.tsx`
- [x] T070 [US1] E2E: V3 (search Silom, draw an L, area + zone + frontage, envelope follows the L), crossing edges and 2-corner cases in `tests/e2e/draw.spec.ts`

*Story 6 build notes (PK-42):* **Decisions (user, 2026-12-06):** (1) **No Terra Draw (change to T067, ADR-002, TECH_RESEARCH §2):** drawing is built in-house on MapLibre in `src/map/draw.ts`, because Terra Draw's validation refuses a crossing edit instead of keeping it drawn red (AC4) and it closes shapes by clicking the first point instead of through our Confirm (AC5). Map clicks add corners; corners are draggable `Marker`s styled as survey pegs (`.survey-peg` in `global.css`); a transparent 16 px line layer picks the road edge; the Plot card also steps edges with ‹ ›. No new dependency. Not done: snapping and adding a corner mid-edge. (2) **Station prefill:** Yes only when the whole plot lies inside the union of the 500 m buffers (`stationCoversPlot`, clipper difference < 0.5 m²), so the ข้อ 22 relaxation is never over-claimed. (3) **R5 estimate waits for confirm:** a lane-count estimate is prefilled with "Estimate from N lanes, confirm"; the store evaluates with no road width until the user clicks "Use N m" or edits it. **Frontage suggestion:** each road line is scored on its own (mean distance from an edge's two ends and midpoint), and named roads are preferred over unnamed OSM ways (mostly driveways and service lanes); a real-data test checks Ratchadamri gets edge 3 on Ratchadamri Road. Per-point minima across all roads had picked edge 2 there. Roads farther than 100 m are ignored. **Zone:** the zone holding most of the plot's area (`detectZone`); none → `OUTSIDE_PLAN_AREA` (new `EvaluationInput.outsidePlanArea`, replaces `ZONE_WHATIF`); a zone without rules → `ZONE_WHATIF`; the override select lists the loaded rule sets. The zone map and station buffers (`loadPlanData`) load only on the first drawn plot; a failure gives "The zone map could not load" and a พ.5 what-if. After a corner drag, only zone and station are re-read (250 ms settle); the user's edge and width are kept. **Validation:** issues moved to `src/domain/scenario/validate.ts`; new `PLOT_TOO_MANY_CORNERS` ("Use at most 100 corners", CHK024); a crossing plot reports only `PLOT_SELF_INTERSECTS` (a bow-tie's area cancels to zero, which used to add `PLOT_ZERO_AREA`); a flat (collinear) plot is `PLOT_ZERO_AREA`. G8 property test: 300 random junk scenarios never throw. **Store:** `presetId` is `null` for a drawn or cleared plot; `ValidInput` gains `placeKey` (preset id or `drawn-N`, re-runs the carve) and `roadName`; Draw a plot empties the stage (old result hidden) and Cancel restores it. **Search:** Photon is biased to central Bangkok (`lat`/`lon`) but not limited to it, so a Chiang Mai search still shows the outside-plan what-if; `https://photon.komoot.io` added to the CSP `connect-src`. The empty stage card shows "Draw a plot" plus the 3 presets. Already in place from Stories 2 and 4: the Cut List and Checklist drawer out-of-date stripe. Found, not fixed (outside this story): the narrow-soi and L-shaped presets sit next to named roads (Rama IV, Soi Si Lom 6) on edges other than their preset frontage, so on real data the suggestion would differ from their declared frontage. **Stage 8 fixes (user: "all 5", 2026-12-06):** D1: the Area showed "–" until the road width was set, because it came from the last valid result; it now comes from the corners themselves (`plotArea`) whenever the shape is good, and keeps the last good area while the shape is broken. With a good shape and no width yet, the Cut List says "Set the road width to see its limits" instead of "Fix the plot…". D2: the out-of-date fade (`opacity: 0.6`) also faded the sticky Result line's background, so the rail scrolling under it showed through; now only its contents fade. D3: place search had `role="combobox"` but no keys; ↑/↓ now move a highlighted option (`aria-activedescendant`, focus stays in the input), Enter picks, Escape closes. D4: a cleared or being-drawn plot showed the loading skeleton forever; the Cut List now shows DESIGN §8's Empty state (5 ghost rows at 40 % + "Draw a plot to see what the law allows"). D5: the DESIGN §6 note "Best on a laptop: drawing a plot needs a mouse" now shows below 768 px. Tests: `PlotCard.test.tsx`, `CutList.test.tsx`, `PlaceSearch.test.tsx`; E2E: AC4 now checks the sticky Result line stays opaque, and a new 375 px note test in `tests/e2e/draw.spec.ts`. Seen, not changed: Photon's Bangkok bias means "Chiang Mai" only finds Bangkok places (panning still reaches the outside-plan what-if); the width stepper starts at 1 m from "Required"; a failing design card in the dock is a few px taller than its neighbours (Story 3).

---

## Story 7: Live what-if, assumptions and "Recommend one"

**Goal**: change the road, building type (all six options), or any modelling assumption and everything updates at once without reloading or moving the camera; "Recommend one" picks the type with the most legal floor area and says why.

**Depends on**: Story 4. **UI states (DESIGN §8–9)**: assumptions editor drawer (ranges shown, out-of-range rejected in place); changed-cut flash (160 ms, off under reduced motion); Recommend line in the Plot card. **Covers**: US3-1 to US3-6; FR-022, FR-037, FR-050, FR-052; SC-002, SC-005; Edge case: extreme assumption values. Contract G11.

**Domain citations**: MR 33 ข้อ 2 (30,000 m² cap at 12 m); MR 33 ข้อ 6 / BMA ข้อ 52 (land open 30 % housing vs 10 % other); BMA ข้อ 84–85 (parking per use); Plan ข้อ 22 (use-in-zone road tests).

**Acceptance criteria**
1. On the Ratchadamri preset, reducing the road to 12 m caps the maximum floor area at 30,000 m², names MR 33 ข้อ 2 as governing, and lowers the envelope's height limit.
2. Below 10 m, buildings ≥ 23 m or ≥ 10,000 m² are not allowed, designs fall back to low-rise rules, and the checklist states why.
3. Picking any of the six building-type options changes the type-dependent rules (land open space 30 % for housing vs 10 % otherwise, parking rates, use-in-zone road tests) and updates all outputs.
4. "Recommend one" names the type with the most legal floor area on this plot and road, with a one-sentence reason and no money figures.
5. Editing efficiency, unit or room size, floor-to-floor heights, podium floors, basement levels or the mixed-use split updates unit/room counts, parking, heights and checklists instantly; out-of-range values are rejected in place with the allowed range.
6. No input change reloads the page or moves the camera.
7. (G11 as revised, user decision 2026-12-06) `evaluate` p95 ≤ 50 ms on the benchmark plot with "Recommend one" (all five types); on a 100-corner plot one building type's p95 ≤ 50 ms is measured and reported, because the shell evaluates "Recommend one" one type per animation frame there. Gated by `pnpm test:speed`.

- [x] T071 [P] [US3] RED: `ASSUMPTION_OUT_OF_RANGE` tests for each field (`data-model.md Assumptions.efficiency`, `Assumptions.condoUnitM2`, `Assumptions.hotelRoomM2`, `Assumptions.f2f`, `Assumptions.podiumFloors`, `Assumptions.basementLevels`, `Assumptions.parkingM2PerSpace`, `Assumptions.mixedSplit`) in `src/domain/scenario/assumptions.test.ts`
- [x] T072 [P] [US3] RED: recommendation tests (most floor area wins; reason has no currency) in `src/domain/recommend.test.ts`
- [x] T073 [P] [US3] Add the G11 benchmark (100-corner plot, `"recommend"`) in `src/domain/evaluate.bench.ts`
- [x] T074 [US3] Implement assumption range checks in `src/domain/scenario/assumptions.ts` and `recommend` (evaluate all five types) in `src/domain/recommend.ts`; wire both into `src/domain/evaluate.ts`
- [x] T075 [US3] Build the assumptions editor drawer (ranges, in-place rejection, mixed split summing to 100) in `src/ui/AssumptionsDrawer.tsx`
- [x] T076 [US3] Add the Recommend line and the changed-cut flash; keep the camera across updates in `src/ui/PlotCard.tsx`, `src/ui/CutList.tsx`, `src/map/maplibre.ts`
- [x] T077 [US3] E2E: V2 (30 → 12 → 8 m, no reload, camera unchanged) and V5 (cycle all 6 types) in `tests/e2e/whatif.spec.ts`

*Story 7 build notes (PK-43):* **Decisions (user, 2026-12-06):** (1) **G11 revised.** Measured before this story (Node, `pnpm bench`): one type on a 100-corner plot took 225–754 ms, almost all of it in `shrinkToArea` (18 clipper offsets per call, called 60–175 times per evaluation by the parking search). Its bisection became a bracketed Newton search (area falls at about the perimeter's rate) that also reuses earlier offsets of the same rings within one evaluation; results stay within 0.25 m² under the target (`src/domain/design/plates.test.ts`). Now: benchmark plot with "recommend" (all five types) p99 17 ms (was 46 ms); 100 corners, one type, p99 23–51 ms (was 233–756 ms). G11 now reads: benchmark plot with "recommend" p95 ≤ 50 ms; on a 100-corner plot one type p95 ≤ 50 ms is measured and reported, because the shell evaluates "Recommend one" one type per animation frame (`comparing` in the store, "Comparing building types…" in the Plot card), so no single frame does the whole comparison. `evaluate("recommend")` itself still runs all five types synchronously (the pure contract); the store and the domain combine them with the same `withRecommendation`. (2) **Tie-break:** most floor area first (within 1 m², the same cap); then the most floor area left for uses after parking (parking counts toward the cap); then the selector's order. The reason is one sentence and names the runner-up or the tie, never money (`src/domain/recommend.ts`). With "recommend", the rules table, designs and checklists are the picked type's own, so the 30 % / 10 % land-open figure follows the pick. **Assumptions:** `ASSUMPTION_OUT_OF_RANGE` carries the `field`; `evaluate` refuses out-of-range assumptions (G8); the store's `setAssumptions` checks the merged values and changes nothing if any is out of range. The editor drawer opens from "Edit assumptions" in the expanded Assumptions list; a value outside its range stays in the field, marked, with the range message, and is never stored; efficiency is edited in %; the mixed split edits retail and office, and residential takes the rest. The always-visible list shows the current values. **Checklist (AC2):** the "Under 23 m (low-rise)" row now says why: "The 8 m road is under 10 m (MR 33 ข้อ 2), so only a low-rise building is allowed…", or the frontage under 12 m. **Flash:** a Cut List row whose shown value changed gets `data-flash` (a/b alternate, so back-to-back changes replay); 160 ms tint, only under `prefers-reduced-motion: no-preference`; never on the first result. **Camera (AC6):** inputs already kept the camera (only a new place re-frames); the stage now counts camera moves in `data-camera-moves` and the V2/V5 E2E checks it is unchanged, and that no reload happened. `pnpm bench` now runs only the `domain` project (it ran the file four times). Vitest 5 moved `bench` to a test-context fixture; the bench uses `test(..., ({ bench }) => bench.compare(...))`. **Stage 9 review fixes (user-approved, 2026-12-06; `docs/reviews/PK-43-stage9-findings.md`):** (A1) Mixed always re-splits from the area actually built, 0 % retail included (it skipped the re-split, so 0/40/60 on a 28 m plot built 4 condo units instead of about 38). A use with a 0 % share gets no floors, and Mixed's retail share counts as one of its own uses, so 100/0/0 builds shops only and fails on parking, not on "No room is left for offices". (A2) Cancel while drawing keeps the building-type and assumption edits made meanwhile, and re-evaluates. (A3) While the input is invalid the Recommend line reads "Out of date: …" on the stripe, like the Cut List. (A4) The low-rise note never rounds a width up to its limit (9.99 m, not "10 m"). (B1) Assumption errors show when the edit ends (blur or Enter), never mid-typing; they are announced politely (`aria-live`, not `role="alert"`) in a line kept for them, so nothing below moves. (C2) **G11 gate:** `src/domain/evaluate.speed.test.ts` runs alone via `pnpm test:speed` (own Vitest config, also a CI step), because timed inside the parallel `pnpm test` it measured 54–60 ms for a 15 ms call. It asserts the benchmark plot with "recommend" p95 ≤ 50 ms (about 15 ms here) and 100 corners, one type, p95 ≤ 150 ms (3 × headroom for slower CI machines; 22–51 ms here, every type near 50 ms, not only Mixed; raised from 2 × at Stage 10, user decision, because the GitHub runner measured 51–108 ms); best of 3 attempts. (D1) `withRecommendation` throws unless given exactly the five results. (D2) `DOMAIN_API_VERSION` 2; the contract lists the new exports. (N6) When all five types reach the same floor area the reason says so ("All five types reach the same floor area, 64,000 m²; X leaves the most for uses after parking (…)"). (N9) DESIGN §7.3 now describes the build: an "Edit assumptions" button in the expanded list opens the editor, not a "▸" in the collapsed line. The always-visible list now names every editable default (floor heights, parking per space, the mixed split) in the editor's formatting. Types: `Recommendation` is a union on `type: null`; the solver, stack and limits take `ConcreteBuildingType`.

---

## Story 8: Share an exact scenario

**Goal**: "Copy link" makes a URL that reproduces the exact plot, road, type, assumptions, selected design and ghost toggle; a damaged link falls back to the default preset with a message.

**Depends on**: Story 7. **UI states (DESIGN §8)**: Shared link *Default* (loads the scenario), *Error* (toast "This link could not be read. Showing the Ratchadamri example instead."). **Covers**: US4-1, US4-2; FR-051; contracts/scenario-link.md; research R2.

**Domain citations**: none (no rules).

**Acceptance criteria**
1. Copying the link of any scenario and opening it in a fresh browser window shows the same plot, road, type, assumptions and results.
2. A damaged or tampered link shows "This link could not be read. Showing the Ratchadamri example instead." and loads the default preset instead of failing.
3. The encode → decode round trip is exact for every preset and for random valid scenarios.

- [ ] T078 [P] [US4] RED: link codec round-trip property test and tampered-link tests per `contracts/scenario-link.md` (`data-model.md Scenario` fields including `Scenario.showRemoved`, only `Assumptions` overrides stored) in `src/domain/scenario/link.test.ts`
- [ ] T079 [US4] Implement the link codec and Valibot schema in `src/domain/scenario/link.ts`, `src/domain/scenario/schema.ts`
- [ ] T080 [US4] Sync the store with `#s=` (read at boot, write on change, `LINK_UNREADABLE` toast) in `src/state/urlSync.ts`; add `Copy link` to the top bar in `src/ui/TopBar.tsx`
- [ ] T081 [US4] E2E: V6 (change 4 inputs, copy, open in a new context, same outputs) and V7 (`/#s=garbage`) in `tests/e2e/share.spec.ts`

---

## Story 9: Break suite, accessibility and performance

**Goal**: prove the tool never crashes or goes blank, is usable by keyboard and screen reader, and meets the speed targets, before the release gate.

**Depends on**: Stories 1–8. **UI states (DESIGN §8)**: every *Error* state in the table, responsive breakpoints (DESIGN §6). **Covers**: SC-005, SC-006, SC-007, SC-008, SC-010; FR-054; remaining edge cases (very large plot `LARGE_PLOT_PARTIAL`, corner plot `ONE_ROAD_ONLY`, 3D lost); checklist CHK026–CHK031.

**Domain citations**: none new.

**Acceptance criteria**
1. Every edge case in spec.md produces its stated message, with zero crashes or blank screens, in one end-to-end run (V8).
2. Orbiting the 3D scene with the real site loaded for 10 s gives p95 frame time ≤ 33.3 ms (≥ 30 fps) on a laptop with integrated graphics; the renderer string is recorded (V9).
3. A cold load on a preview deployment at 10 Mbit/s + 40 ms shows the default results within 5 s (median of 5 runs) (V10).
4. All text meets WCAG AA contrast; every action has a keyboard path; drawers trap focus, close on Esc and return focus; results changes are announced politely; nothing relies on colour alone.
5. At 1440, 1280, 1024, 768 and 390 px widths the layout follows DESIGN §6 with no horizontal overflow.
6. A first-time user goes from opening the link to seeing three designs for a plot they drew in under 3 minutes, without instructions (manual walkthrough, recorded in the PR).

- [ ] T082 [P] Write the V8 break suite (crossing edges, 2 corners, tiny plot, road blank, efficiency 0, outside Bangkok, WebGL lost, site data blocked, bad link) in `tests/e2e/break.spec.ts`
- [ ] T083 [P] Add `LARGE_PLOT_PARTIAL` and corner-plot notices with tests in `src/domain/evaluate.ts`, `src/domain/evaluate.test.ts`
- [ ] T084 [P] Add an accessibility pass (axe in Playwright, keyboard paths for corner placement and edge pick, polite live region on the Result line) in `tests/e2e/a11y.spec.ts`, `src/ui/CutList.tsx`, `src/map/draw.ts`
- [ ] T085 [P] Implement the responsive breakpoints from DESIGN §6 in `src/ui/*.module.css`
- [ ] T086 Measure V9 (orbit trace) and V10 (throttled cold load) and record the results in `docs/research/tech/PERF_RESULTS.md`
- [ ] T087 Run the SC-010 first-use walkthrough and record it in `docs/research/ux/FIRST_USE.md`
- [ ] T093 [P] City polish carried from Story 5 (user decision, 2026-12-06; looks only, dropped first if the deadline is tight): haze fading neighbours into `--bg-stage` from about 350 m, and a `--city-top` roof colour on neighbours (DESIGN §10), in `src/map/siteLayers.ts`

---

## Story 10 (stretch): Gazette evidence crops

**Goal**: each rule drawer shows a crop of the gazette or ordinance page with the cited sentence boxed in red. **Depends on**: Story 1. **UI states**: Rule drawer *Loading* (box at the crop's aspect ratio). **Covers**: US5-1. **Domain citations**: the same pages as each rule's `Citation`.

**Acceptance criteria**
1. Opening a rule drawer shows a crop of the source page with the cited sentence boxed, linking to the full page; the FAR rule shows the ข้อ 22 para 3(1) sentence boxed.

- [ ] T088 [US5] Generate page crops with a box per citation into `public/evidence/*.webp` via `scripts/evidence/crop.ts`; add the crop path to `Citation` in `src/domain/rules/types.ts`
- [ ] T089 [US5] Show the crop in `src/ui/RuleDrawer.tsx`, with the E2E check in `tests/e2e/rules.spec.ts`

## Story 11 (stretch): Second zone ย.10

**Goal**: plots in (or overridden to) ย.10 use that zone's cited FAR, OSR and use rules, added as data. **Depends on**: Story 4. **Covers**: US6-1, FR-019. **Domain citations**: Bangkok Comprehensive Plan B.E. 2556, the ย.10 clause (FAR 8:1, OSR 4 %).

**Acceptance criteria**
1. The Ratchadamri plot set to ย.10 as a condo shows FAR 8:1 (51,200 m² maximum floor area) and OSR 4 % (≥ 2,048 m² open space), with their clauses cited.

- [ ] T090 [US6] RED then GREEN: ย.10 example test in `src/domain/evaluate.test.ts`; rule data in `src/domain/rules/data/ya10.ts`

## Story 12 (stretch): Checklist export

**Goal**: download the rules and every design's checklist as a CSV file, each row with its clause in Thai and English. **Depends on**: Story 4. **Covers**: US7-1.

**Acceptance criteria**
1. Exporting gives a file with one row per rule per design, with parameter, permitted, proposed, verdict and clause.

- [ ] T091 [US7] RED then GREEN: CSV builder (UTF-8 with BOM for Thai) in `src/domain/checklist/export.ts`, `src/domain/checklist/export.test.ts`; add the Export button in `src/ui/ChecklistDrawer.tsx`

## Story 13 (stretch): Surrounding city for the whole พ.5 zone

**Goal**: widen the site snapshot from about 600 m around the presets (Story 5) to the พ.5 zone bounding box plus 500 m, so a plot drawn anywhere in the zone sits among real neighbours (user decision, 2026-12-06). **Depends on**: Story 5. **Human step**: Thai-IP connection. **Covers**: FR-040 away from the presets.

**Acceptance criteria**
1. `pnpm snapshot --extent pa5` downloads buildings and roads for the พ.5 bounding box plus 500 m, with the same privacy whitelist and manifest checks as Story 5.
2. Over 2.5 MB gzipped → split: the preset area loads first, the rest lazily only when a plot outside it is shown.
3. A plot anywhere in the zone shows real neighbours; outside the data, plain ground with the "could not load" notice.

- [ ] T092 [US1] Run `pnpm snapshot --extent pa5`; add the split and lazy load only if the size check fails

---

## Story 14 (stretch): Plot editing extras: snapping and mid-edge corners

**Goal**: the editing extras Terra Draw had built in, which Story 6's in-house drawing left out (user decision, 2026-12-06): add a corner mid-edge, snap corners, remove a corner. Build only if time remains.

**Depends on**: Story 6. **Covers**: FR-001 (nicer editing, not required).

**Acceptance criteria**
1. Dragging the middle of an edge in edit mode adds a corner there that drags like the others; at most 100 corners.
2. While drawing or dragging, a corner within about 8 px of another corner (or the first corner) snaps onto it.
3. A corner can be removed (right-click, or Delete on a focused peg), never below 3 corners.
4. A snap or insert that makes edges cross shows the red dash and the fix message; the last valid result stays, out of date (Story 6 AC4).
5. Each action has a keyboard path (Story 9, T084).

- [ ] T094 [US1] RED: `insertCorner` / `removeCorner` store tests (road edge kept on the same side) in `src/state/draw.test.ts`, midpoint features in `src/map/draw.test.ts`
- [ ] T095 [US1] Implement midpoint handles, pixel snapping and corner removal in `src/map/draw.ts`, `src/state/store.ts`
- [ ] T096 [US1] E2E: insert a corner mid-edge, snap to the first corner, remove a corner in `tests/e2e/draw.spec.ts`

---

## Dependencies and parallel work

- Within a story, `[P]` test tasks can be written together (different files); implementation follows in task order.
- Across stories, Story 5 (site data) can run alongside Stories 3–4 after Story 2. Stories 10–12 can follow their dependency at any time.
- Example (Story 3): T038, T039 and T040 together → T041–T046 in order → T047 and T048 together → T049.

## Implementation strategy

1. **MVP (Stories 0–4)**: preset plots → cited rules → envelope → three designs → checklists, in 3D. Covers the brief's core output on the benchmark.
2. **Complete brief (Stories 5–8)**: real city, any drawn plot, live what-if with Recommend, shareable link.
3. **Harden (Story 9)**, then Stage 14 release.
4. **Stretch (10–12)** only if time remains before the deadline.

## Open requirement gaps carried into stories

| Checklist item | Resolved in |
|---|---|
| CHK005 envelope-bound sizing | Story 3 (T045 follows research R7: fill to the cap or the envelope, whichever binds first) |
| CHK006 preset definitions | Story 1 (T021) |
| CHK007 EIA outcome | Story 4 (T051: known-gap row, since the trigger source is unverified) |
| CHK008 large-plot threshold | Story 9 (T083) |
| CHK009 / SC-010 verification | Story 9 (T087 manual walkthrough) |
| CHK010 empty stage vs default preset | Story 6 (T069: empty card shown when the plot is cleared) |
| CHK023 hosting limits | Story 0 (T005) |
| CHK024 100-corner limit message | Story 6 (T065) |
| CHK027, CHK031 keyboard and live region | Story 9 (T084) |
