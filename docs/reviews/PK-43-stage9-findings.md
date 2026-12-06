# PK-43 (Story 7: Live what-if, assumptions and "Recommend one") — Stage 9 review findings & fix plan

- **Branch:** `feat/pk-43-live-whatif` · **Stage:** `09-review-and-security` · **Reviewed:** 2026-12-06
- **Baseline before fixes:** `pnpm typecheck`, `pnpm lint`, `pnpm format:check` clean; `pnpm test` 45 files / 752 tests green.
- **Reviewers:** spec convergence, code + React/a11y, silent-failure hunter, test-coverage analyser, type-design analyser, security (differential-review + fp-check). Six read-only subagents.
- **User decision (2026-12-06):** apply **ALL** bundles A–D, **all** nits N1–N9 and **all** tests T1–T8, in a fresh session. Hotel-rooms issue → separate `/bug` ticket later (not in PK-43).
- ✔︎ = reproduced or verified by the main session against the code.

## How to execute (fresh session)

1. Work on `feat/pk-43-live-whatif`. Stay in Stage 9 (do not `/advance` until all green).
2. TDD: for each approved item write the failing test first (RED), then the minimal fix (GREEN).
3. Suggested order: T-tests scaffolding → A → B → D → C (paperwork last, incl. Linear AC7 text) → nits → docs (contract, spec FR-037).
4. Finish with: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test && pnpm e2e`.
5. Tick items; post a Linear checkpoint comment on PK-43; then the user runs `/advance`.

## Applied (2026-12-06, fresh session)

Every item below is ticked: TDD, each fix with a failing test first. Final run on the branch:
`pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm format:check` ✓ · `pnpm test` 47 files / 776 tests ✓ ·
`pnpm test:speed` 6/6 ✓ (benchmark plot + recommend p95 ≈ 15 ms; 100 corners 22–50 ms) ·
`pnpm e2e` 40/40 ✓. Notes beyond the plan:
- **T4 found a bug:** 100/0/0 failed every design with "No room is left for offices" and slipped in
  residential at 0 %. Fixed (a 0 % use gets no floors; Mixed's retail share counts as its own use):
  it now fails or passes on parking.
- **C2 decision:** a timing test inside the parallel `pnpm test` read 54–60 ms for a ~15 ms call,
  so the gate runs alone (`pnpm test:speed`, `vitest.speed.config.ts`, CI step). The 100-corner
  figure stays "measured and reported" at 50 ms and is gated at 100 ms; every type sits near 50 ms,
  not only Mixed, so no Mixed-only tweak. *(Stage 10, user decision: the gate is now 150 ms, 3 ×,
  because the GitHub runner measured 51–108 ms on PR #9.)*
- **N6 changed visible copy:** on Ratchadamri 30 m, the line now reads "All five types reach the
  same floor area, 64,000 m²; … leaves the most for uses after parking (…)". Tests and E2E updated.
- **T7 found a weak check:** the open-space total is 1,920 m² for every type there (OSR 3 % of
  64,000 m² equals 30 % of the land); the E2E now pins the land share line (30 % vs 10 %).
- **N9:** DESIGN §7.3 changed to describe the build (button in the expanded list).
- **N8:** done in full (union type, `ConcreteBuildingType` in solver/stack/limits, readonly range).

## Security audit — clean

No Critical/Important. All 4 candidates were false positives under fp-check: tab-freeze from extreme numbers (every field is bounded in `ASSUMPTION_FIELDS`, checked in the store and again in `evaluate`); prototype pollution (keys come from the fixed field list); stale "Recommend" race (run counter); `shrinkToArea` cache growth (`WeakMap`, ≤ 40 samples). No `innerHTML`/`eval`; CSP untouched; `package.json` only changes the `bench` script, no dependency changes. Future note: when share links land, re-validate URL-fragment values (the `assumptionIssues` check in `evaluateType` already covers it).

## Bundle A — wrong numbers or stale/lost information (Important)

- [x] **A1 ✔︎ Mixed use with 0 % retail ignores the split.** `src/domain/design/solve.ts:265` `splits = … && plan0.podiumTargetM2 > 0` skips the re-split pass when retail is 0. Reproduced on a 28 m square, 30 m road: split 0/40/60 → slab office 3,072 m² / residential 256 m² (**4 units**); 1/40/59 → office 1,280 / residential 2,304 (**38 units**); podium-tower at 0 % retail has **no residential at all**. Line predates this branch, but PK-43 made 0 % retail reachable. **Fix:** decide `splits` by "this is the mixed type" (e.g. `Number.isFinite(plan0.podiumTargetM2)`), not by retail > 0. Test: 0/40/60 on a tight plot keeps ~60 % residential.
- [x] **A2 ✔︎ Assumption and building-type edits made while drawing are silently undone on Cancel.** `src/state/store.ts:324` `set({ ...beforeDraw, … })` restores the whole pre-draw scenario. **Fix:** keep the live `assumptions` and `buildingType` when restoring; `schedule()` if they changed. Store test.
- [x] **A3 ✔︎ The Recommend line keeps an old pick and old m² figures when the input becomes invalid.** `src/ui/PlotCard.tsx:63, 408-413` reads `lastValid.recommendation` with no stale marking, while the Cut List shows "Out of date" (FR-054). **Fix:** when `evaluation?.status === "invalid"`, hide the line or give it the stale style and an "Out of date:" prefix. PlotCard test.
- [x] **A4 ✔︎ The low-rise note rounds the width that triggered it.** `src/domain/checklist/checklist.ts:240-242` uses `fmt` (1 decimal): a 9.99 m road reads "The 10 m road is under 10 m (MR 33 ข้อ 2)…"; 11.96 m frontage → "12 m frontage is under 12 m". **Fix:** format with 2 decimals here (or floor to 1 decimal: never round up across the limit). Test at 9.99 m and 11.96 m.

## Bundle B — assumptions drawer typing feedback (Important, accessibility)

- [x] **B1 Range error is announced on every keystroke, and the fields below jump.** `src/ui/AssumptionsDrawer.tsx:88-105, 192-196`; error box `Rail.module.css:573, 696`. Typing "60" in Efficiency passes through "6" (< 40 %): `role="alert"` interrupts screen-reader users, then disappears; the inserted error row shifts the grid. **Fix:** keep "in-range applies instantly", but show the error (and `aria-invalid`) on blur/Enter; use `aria-live="polite"`; reserve the message's space (always-present span with `min-block-size`). Test: typing "6" then "0" never shows an error; blur on "6" does.

## Bundle C — speed target (G11 / AC7) paperwork and a gate that can fail (Important)

The G11 revision itself is a **recorded user decision** (tasks.md Story 7 build notes, `contracts/domain-api.md:47`). What remains:
- [x] **C1 AC7 text drift.** `specs/001-plot-feasibility-tool/tasks.md:272` and Linear PK-43 AC7 still say "p95 ≤ 50 ms for a 100-corner plot with Recommend one". **Fix:** update both to the revised G11 wording, naming the 2026-12-06 decision.
- [x] **C2 The benchmark cannot fail.** `src/domain/evaluate.bench.ts:38-49` asserts no threshold, and `pnpm bench` is not in `pnpm test`. Measured on this laptop: benchmark plot + recommend comfortably under; 100 corners per type p95 21.8–51.2 ms (**mixed 51.2 ms, just over 50**). **Fix:** a plain Vitest test that times N runs and asserts p95 (benchmark plot + recommend ≤ 50 ms; 100-corner single type with CI headroom), and decide whether mixed's 51 ms needs a tweak or the 100-corner figure stays "measured and reported".

## Bundle D — Recommend API safety and contract doc (Important, no bug today)

- [x] **D1 `withRecommendation` pairs results to types by array position, with silent fallbacks.** `src/domain/evaluate.ts:123-131` (`RECOMMENDABLE[i] ?? "mixed"`, `?? results[0]`). Safe today (store always passes 5 in order), wrong silently for any future caller. **Fix:** throw if `results.length !== RECOMMENDABLE.length` and drop the `??` fallbacks (or type the parameter as a 5-tuple).
- [x] **D2 Public API drifted from `contracts/domain-api.md`.** New exports in `src/domain/index.ts` (`withRecommendation`, `RECOMMENDABLE`, `Recommendation`, `ASSUMPTION_FIELDS`, `assumptionIssues`, `readField`, `writeField`, `rangeMessage`, `MIXED_SPLIT_MESSAGE`, `BUILDING_TYPE_LABELS`, `ConcreteBuildingType`, `AssumptionField`, `AssumptionRange`), the new `Evaluation.recommendation` field and the new `IssueCode` are not in the contract; `DOMAIN_API_VERSION` still 1. **Fix:** add them to the contract, note when `withRecommendation` throws, bump to 2 (or say why not).

## Tests to add alongside the fixes (from the coverage review, criticality ≥ 6)

- [x] T1 Road 9.99 m / frontage 11.96 m note (covers A4).
- [x] T2 Every type infeasible under Recommend, through `evaluate` and PlotCard ("No building type fits…"); probe found retail-heavy setups do this (e.g. 100/0/0 split at 30 m).
- [x] T3 Property test over `ASSUMPTION_FIELDS` ranges + valid splits: status ok, finite numbers, low-rise limits below 10 m, GFA ≤ cap, parking passes.
- [x] T4 Mixed split edges 100/0/0 and 0/0/100 (accepted; pin the intended result).
- [x] T5 `outcomeOf` tie-break: 64,000 vs 63,999.5 m², different parking, an infeasible larger design ignored.
- [x] T6 Drawer: focus moves into the dialog on open; Tab stays inside; keyboard-only e2e edit.
- [x] T7 e2e type switching proves outputs change (e.g. open-space row condo 1,920 m² vs a 10 % type).
- [x] T8 Reduced-motion flash: `emulateMedia({ reducedMotion: "reduce" })` → `animationName: none`; otherwise 160 ms.
- [x] (T9 p95 gate = C2.)

## Nits

- [x] N1 Range formatting duplicated: `AssumptionsDrawer.tsx:28-30` vs `assumptions.ts:149-155`. Export one `rangeText(r)` and use it in both.
- [x] N2 `AssumptionsLine.tsx:23` rounds efficiency (75.5 % shows as 76 %). Use the drawer's formatting.
- [x] N3 Integer fields silently accept "2.0000001" (`AssumptionsDrawer.tsx:95` rounds to 1e-6 first). Only apply that rounding for scaled (%) fields.
- [x] N4 Mixed-split fields show no allowed range (DESIGN §7.3). Add "Whole numbers, 0–100 %; residential takes the rest."
- [x] N5 FR-052 always-visible list omits floor heights, parking m²/space and the mixed split (`AssumptionsLine.tsx:22-23`).
- [x] N6 Recommend copy when all five tie at the cap reads "allows the most floor area here (64,000 m², tied with 4 other types)". Say "All five types reach the 64,000 m² cap; X leaves the most for uses after parking (…)".
- [x] N7 Tie-break order is only in tasks.md notes and `recommend.ts:1-3`; add one line under FR-037 in spec.md.
- [x] N8 Types (optional): `Recommendation` as a discriminated union for `type: null`; narrow `evaluateType`/`useStack`/`LimitInput` to `ConcreteBuildingType`; `readonly` props on `AssumptionRange`; comment on `writeField`'s widened key.
- [x] N9 DESIGN §7.3 opens the editor from "editable defaults ▸" in the collapsed list; the build uses an "Edit assumptions" button inside the expanded `<details>`. Change it, or record it as a decision.

## Out of scope for PK-43 (suggest separate `/bug` tickets)

- **✔︎ Hotel at 12 m: podium-tower and stepped give 42 rooms out of 30,000 m².** Parking (18,496 m²) and retail (9,248 m²) fill the cap, leaving 2,256 m² of hotel; the slab gives 398 rooms. Same numbers on `main`, so it predates this branch (design solver, PK-39/40).
- **Road width silently clamped/rounded** in `setRoadWidth` (PK-37).
- **SC-005:** "Recommend one" on a 100-corner plot takes ~5 frames × ~50 ms ≈ 250 ms (accepted by the G11 decision; a "Comparing building types…" status shows meanwhile).
- Below 80 % confidence: rows also flash on a preset switch (DESIGN §2 asks only for later input changes).
