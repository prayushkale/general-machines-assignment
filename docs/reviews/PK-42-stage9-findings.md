# PK-42 (Story 6: Draw your own plot) — Stage 9 review findings & approved fix plan

- **Branch:** `feat/pk-42-draw-plot` · **Stage:** `09-review-and-security` · **Reviewed:** 2026-12-06
- **User decision (2026-12-06):** apply **ALL** bundles A–F **and** the nits, in a fresh session.
- **Baseline before fixes:** `pnpm typecheck`, `pnpm lint`, `pnpm format:check` clean; `pnpm test` 39 files / 617 tests green.
- **Security audit (differential-review + insecure-defaults + fp-check):** no Critical/Important. CSP adds only `https://photon.komoot.io` to `connect-src`; query encoded via `URLSearchParams`; Photon response valibot-validated; names rendered as React text only; `RULESETS` lookup uses `Object.hasOwn`.
- ✔︎ = verified by the main session against code (or reproduced).

## How to execute (fresh session)

1. Work on `feat/pk-42-draw-plot`. Stay in Stage 9 (do not `/advance` until all green).
2. TDD: for each item write the failing test first (RED), then the minimal fix (GREEN).
3. Suggested order: E-tests scaffolding → A → B → C → D → nits → F (docs).
4. Finish with: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm e2e`.
5. Tick items below as done; post a Linear checkpoint comment on PK-42; then user runs `/advance`.

**Applied 2026-12-06 (fresh session):** all items ticked below, test first; notes in *italics* where the result differs from the plan. New issue codes: `PLOT_REPEATED_CORNER`, `PLOT_OUT_OF_RANGE` (domain), `ROAD_WIDTH_UNCONFIRMED`, `ZONE_READING` (shell-only); new width source `"unset"`.

## Bundle A — results that are wrong or misleading

- [x] **A1 ✔︎ "Reading the road…" can hang + wrong cause.** `src/ui/usePlotAnswers.ts:51-74`: one `try` wraps `detectZone`, `stationCoversPlot`, `suggestRoad`, `prefillRoadWidth`; catch only sends `{ plot, zone: unavailable }`, so `roadNote` stays "Reading the road…" (set in `store.ts` `confirmDrawing`) and a good zone is discarded. **Fix:** separate try per query; zone → "unavailable" only if `detectZone` threw; road catch always sends `roadName: null` + `prefill: prefillRoadWidth(null)` with a note like "Couldn't read the road here; pick the edge and enter the width".
- [x] **A2 ✔︎ Zone override drops what-if labelling.** `src/data/siteQueries.ts:92` `resolveZone` returns `whatIf:false, outside:false` whenever `override` is set; `PlotCard.tsx:228`. Breaks FR-054 ("clearly labelled"). **Fix:** `{ code: override, whatIf: detected === null || !hasRules(detected.code), outside: detected === null }` (decide/word the notice for an overridden outside-Bangkok plot; keep spec copy).
- [x] **A3 ✔︎ Corner drag overwrites the user's station answer.** `usePlotAnswers.ts:58` re-sends `nearStation` on every drag; `store.ts:284` applies it. **Fix:** only apply `nearStation` on the first (reading) answer, or only while the user hasn't touched the station toggle (track a `nearStationSource`/touched flag).
- [x] **A4 Results show while zone is "reading" without a what-if notice.** `store.ts` `evaluateScenario` evaluates "reading" as พ.5; `PlotCard.tsx:228` hides the notice while reading. Also: for 250 ms after a drag, results use the old zone unmarked (`usePlotAnswers.ts:75`). **Fix:** hold results while zone is "reading" (like an unconfirmed estimate), or show the what-if notice during reading. — *Done (2026-12-06): results are held with the shell-only issue `ZONE_READING` (Cut List: "Reading the zone to see its limits…") unless the user set an override, which then shows the what-if line. Not changed: the 250 ms after a drag still uses the previous zone; marking it would flicker the envelope/notice on every drag step.*
- [x] **A5 ✔︎ `evaluate()` throws on huge finite coords.** Reproduced: square side 1e10 m → `RangeError: Scaled coordinate exceeds Number.MAX_SAFE_INTEGER in scalePath64` (clipper2); 1e9 ok. Violates G8. Not reachable from map clicks. **Fix:** `src/domain/scenario/validate.ts` `plotIssues`: coded issue (e.g. new `PLOT_OUT_OF_RANGE`) when any `|coord| > 1e7`; add the 1e10 square (and extend the fast-check generator) in `src/domain/evaluate.invalid.test.ts`. — *Done: code `PLOT_OUT_OF_RANGE` (`MAX_COORD_M` = 1e7); generator adds squares of side 1e7–1e15 (reproduced the RangeError before the fix).*

## Bundle B — drawing

- [x] **B1 ✔︎ Chosen road edge not shown on the map.** `src/map/draw.ts:58` sets `frontage: true` on the feature but no layer in `restyle` (~`draw.ts:177-214`) reads it. **Fix:** add a `draw-frontage` line layer filtered `["all", ["==",["get","kind"],"edge"], ["get","frontage"]]` (thicker ink dash per DESIGN §10).
- [x] **B2 Double-click adds a duplicate corner → false "Plot edges cross".** `store.ts:242` `addCorner`, `draw.ts:146`; `isSimple` (`polygon.ts:59`) treats zero-length edge as crossing. **Fix:** in `addCorner` ignore a corner within ~0.5 m of the previous one (use existing `toLocal`); also refuse corners once `draw.corners.length >= MAX_CORNERS` (exported, unused) and show "Use at most 100 corners" in the drawing card.
- [x] **B3 Zero-area (collinear) plot can be confirmed.** Spec: "Fewer than 3 corners, or zero area: drawing cannot be confirmed". `PlotCard.tsx:126`, `store.ts:255`, first-peg close `draw.ts:121`. **Fix:** run `validatePlot(draw.corners)` while drawing; disable Confirm on `PLOT_ZERO_AREA` with its message; same guard in `confirmDrawing` and the first-peg click.
- [x] **B4 ✔︎ Cancel can fly the camera back to an old search.** `store.ts:249` `set(beforeDraw)` restores stale `viewTarget`; `Stage.tsx:161` flies on identity change. **Fix:** `set({ ...beforeDraw, viewTarget: get().viewTarget })`.
- [x] **B5 Changing the edge keeps the old road's name/estimate.** `store.ts:300` `setFrontageEdge`. **Fix:** for drawn plots (`presetId === null`) on edge change set `roadName: null` and a note like "Set the width for this road" (or re-run `suggestRoad` for that edge).
- [x] **B6 (nit-level) "No road found" falls back to edge 0 silently**, note says "No width in the map data" even when site data never loaded (`store.ts` `applySiteAnswers` `frontageEdge >= 0` guard; `siteQueries.ts:155-162`). **Fix:** distinct notes for "no road near the plot; pick the road edge" vs "site data unavailable".

## Bundle C — place search

- [x] **C1 Stale results pickable with Enter during debounce.** `src/ui/PlaceSearch.tsx:78-99`. **Fix:** in `onChange` always `setActive(-1)` and `setStatus("idle")`.
- [x] **C2 No search timeout.** `src/data/photon.ts:44`. **Fix:** `signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])`; ensure timeout reaches the "Search unavailable…" branch (user abort still silent).
- [x] **C3 Status not reliably announced.** `PlaceSearch.tsx:100-111`: `role="status"` nodes mount with their text; "Searching…" has no role. **Fix:** one always-mounted `<p role="status">` whose text changes (Searching… / Search unavailable, use a preset or pan the map / No place found / N places).

## Bundle D — keyboard focus

- [x] **D1 Focus lost when buttons unmount.** `src/ui/EmptyStage.tsx:12` ("Draw a plot"), `src/ui/PlotCard.tsx:123-141` (Confirm/Cancel). **Fix:** refs + move focus to a stable target (e.g. the "Click the map at each corner" text with `tabIndex={-1}` on start; "Draw a new plot" button on end).

## Bundle E — tests

- [x] **E1 ✔︎ Stale-answer test passes for the wrong reason.** `src/state/draw.test.ts:151-157` switches to a preset first, so `applySiteAnswers` exits on `presetId !== null` (`store.ts:282`) and the `a.plot !== st.scenario.plot` guard is never exercised. **Fix:** draw → keep `stale = scenario.plot` → `moveCorner(2, …)` → `applySiteAnswers({ plot: stale, zone: { status: "known", code: "ย.3" } })` → expect zone/evaluation unchanged. Also make `SiteAnswers.plot` required (`store.ts:49`).
- [x] **E2 `usePlotAnswers` has zero tests.** New `src/ui/usePlotAnswers.test.tsx` (fake timers + `renderHook`): (a) `loadPlan` called once across two drawn plots; (b) three quick moves → one zone read 250 ms after the last; (c) drag doesn't overwrite user-set `frontageEdge`/width/station (A3); (d) `loadPlan` rejects → zone "unavailable", พ.5 what-if wording not outside-Bangkok; (e) a throwing query clears "Reading the road…" (A1).
- [x] **E3 Out-of-order search responses** in `src/ui/PlaceSearch.test.tsx`: two deferred promises, resolve 2nd then 1st → only 2nd's options; first `signal.aborted === true`.
- [x] **E4 Duplicate / collinear corners**: `evaluate.invalid.test.ts` square with a repeated corner → intended issue code; *(chosen code: new `PLOT_REPEATED_CORNER`, "Two corners are on the same spot; drag one apart", instead of the false crossing message)* store test `moveCorner` onto neighbour; B2/B3 store tests.
- [x] **E5 rai-ngan-wah rounding table** for `toRaiNganWah`: 1598, 1601.9, 399.9, 2, 0 m².
- [x] **E6 e2e V3 edge pick asserts nothing.** `tests/e2e/draw.spec.ts`: assert "Edge N of 6" text changes and `data-envelope-area` changes; V3 should assert the envelope follows the L (6 corners, not 5; fix quickstart.md V3 too). — *Done, with a change: the envelope's ground area does not change between edges of this L (same setback on every edge), so V3 asserts a new `data-frontage-edge` stage attribute changes instead, plus `data-plot-corners=6`. `settleRoad` is deterministic: the committed data gives Thaniya Road with no lanes, so it asserts "No width in the map data…" and types 12.*
- [x] **E7 No-suggestion road**: `frontageEdge: -1` leaves edge 0 and is never stored as −1 (`draw.test.ts`).

## Bundle F — docs drift

- [x] **F1 Terra Draw references** (code uses in-house MapLibre draw): amend ADR-002:21 (or add a superseding ADR), `specs/001-plot-feasibility-tool/plan.md:65,132,148`, `DESIGN.md:165`, `docs/research/tech/TECH_RESEARCH.md:15,91`, reword task T067 in `tasks.md`. — *Done; also ADR-004 and research.md mentions. The ESLint ban on `terra-draw*` imports in the domain is left as is.*
- [x] **F2 Corner-plot notice** claimed in PK-42 "Covers" but not delivered by T063–T070 (Story 9 claims it at `tasks.md:308`). **Decision:** remove the claim from Story 6 (tasks.md + Linear PK-42 description), leave it to Story 9.
- [x] **F3** T068 says "search spinner" — code shows "Searching…" text: either add an inline spinner glyph or reword task/DESIGN §8 to match. — *Reworded (DESIGN §8, tasks.md Story 6 header, Linear PK-42).*

## Nits (approved)

- [x] Typeable road width: numeric `<input>` between −/+ (round to whole m), empty when unknown (`PlotCard.tsx:263-292`).
- [x] Unchecked casts: `store.ts:159-162` (`as ZoneDetection`, `as DrawState` → return type / `satisfies`); `PlotCard.tsx:216` `as ZoneCode` → export & reuse `hasRules` guard.
- [x] `PlotCard.tsx:233` hard-coded `id="road-label"` → `useId()`.
- [x] `PlotCard.tsx:126` disabled Confirm → `aria-describedby` to the "Add at least 3 corners" hint.
- [x] `PlotCard.tsx:167` flickering `role="alert"` while dragging → always-mounted `role="status"`.
- [x] `draw.ts:88-93` edit-mode pegs focusable but inert → arrow-key nudge or `tabIndex=-1`; label Corner 1 "Corner 1, close the plot" while drawing.
- [x] `draw.ts:145-146` inline `mouseenter`/`mouseleave` handlers → named so `destroy()` removes them.
- [x] `draw.ts:100` `void source()?.setData(...)` — check MapLibre docs (Context7) whether it returns a promise; add `.catch` if so.
- [x] Unconfirmed estimate shows `ROAD_WIDTH_MISSING` "Enter the road's width" while field shows e.g. 8 m → `ROAD_WIDTH_UNCONFIRMED` "Confirm the estimated width" (store.ts `evaluateScenario`).
- [x] `roadWidthSource` is `"user"` before the user set anything (`store.ts:268`, `siteQueries.ts:159`).
- [x] Plan data never retried after one failure (`usePlotAnswers.ts:35-40` `requested.current`): reset on unavailable + new confirm, or "reload to retry" copy.
- [x] Crossing edges not drawn red while still placing corners (`Stage.tsx:58` uses evaluation-derived `invalid`).
- [x] After "Clear plot", switch map to top-down (`Stage.tsx:156`).
- [x] Enter with nothing highlighted picks the first search result.
- [x] What-if label derived twice (PlotCard.tsx:71 vs `evaluation.notices`) → single source.
- [x] Console errors: prefix with context (`loaders.ts:138`, `PlaceSearch.tsx:42`, `usePlotAnswers.ts:71`).
- [x] Optional privacy microcopy under search: "Search by Photon (komoot)".
- [x] Brittle tests: `siteQueries.test.ts` "< 100 ms" timing → bench or generous budget; e2e AC4 CSS (`position: sticky`/`opacity`) assertions; *(replaced by a behavioural `toBeInViewport` check on the Result line after scrolling the rail back up)* `settleRoad` `isVisible()` branching → stub data for a deterministic path and assert AC2 source note; `map/draw.test.ts` `features[4]` → select by `properties.edge`; rename G8 property test to "never throws".
