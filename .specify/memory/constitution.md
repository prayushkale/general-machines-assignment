# Bangkok Plot Feasibility Tool Constitution

## Core Principles

### I. Law-Traceable Rules (NON-NEGOTIABLE)

- Every regulatory number the tool shows or uses (FAR, OSR, setbacks, height plane, open space,
  road tests, parking rates, thresholds) MUST trace to a clause in a document registered in
  `docs/research/domain/SOURCES.md`, with a local archived copy.
- Each rule MUST carry: plain-English meaning, clause reference, the original Thai sentence, and
  a link to the source document page. A rule with no archived source MUST NOT ship as a rule; it
  is listed as a known gap instead.
- No rule value may come from memory, a model's guess, or a competitor's screenshot. Silicon
  Bricks claims are benchmarks to verify against, never sources.
- Rules are data (a per-zone, per-use table), not scattered constants, so adding a zone is a
  data change with its own citations.

Rationale: the product's value is trust; one unsourced number destroys it.

### II. Strictest Rule Wins, Uncertainty Shown

- Where national rules (Ministerial Regulations) and Bangkok rules (BMA ordinance, city plan)
  overlap, the tool MUST apply all of them and use the strictest, and MUST show which clause
  governed.
- Checklist verdicts MUST be one of: Pass, Fail (with the numeric gap), To settle (law is
  ambiguous: both readings shown, the stricter one applied), or Checked later on drawings.
  Nothing that was not actually checked may display as Pass.
- Every modelling assumption (efficiency, unit/room size, podium floors, mixed-use split,
  parking counted in floor area, FAR bonus off, one road only, 2556 plan in force) MUST be
  visible and labelled as an assumption; user-editable ones MUST be editable.
- A persistent disclaimer MUST state: concept feasibility only, not legal or architectural
  advice; confirm with the district permit office and a licensed architect.

Rationale: a feasibility tool must never over-promise to a developer.

### III. Live, Accurate Geometry

- The allowed space (envelope) MUST follow the plot's real outline for any simple polygon, and
  each rule (setbacks, height plane, open space, FAR) MUST visibly change it.
- Floor areas MUST add up: the sum of a design's floors equals its reported total floor area,
  and every design reported as passing MUST lie inside the envelope. Both are enforced by
  automated tests.
- Any input change (plot, road width, building type, assumptions) MUST update rules, envelope,
  designs and checklists without a page reload, within ~100 ms of perceived latency.
- Invalid or impossible inputs MUST produce a clear, in-place explanation; the tool MUST NOT
  crash, blank the screen, or show stale results as current.

Rationale: the brief judges accuracy and liveness directly, and the reviewers will try to
break it.

### IV. Test-First (NON-NEGOTIABLE)

- Shift-left TDD: for every story, a failing test is written and seen failing (RED) before the
  implementation (GREEN), then refactored.
- The rule engine and geometry MUST have unit tests, including the benchmark case: SB's
  Ratchadamri plot (6,400 m², zone พ.5, 30 m road) → 64,000 m² max floor area, 72 m height at
  the street line, 6 m setback, ≥ 1,920 m² open space.
- Each user-visible flow MUST have at least one end-to-end browser test before it is called done.
- Every bug fix starts with a failing test that reproduces it.

Rationale: correctness claims must be proven by fresh command output, not asserted.

### V. Strict Typing & Simplicity

- All application code MUST be statically type-checked in the strictest practical mode, with
  no unchecked escape hatches except where justified in a code comment.
- Write the minimum clean code for the active story. No speculative abstraction, no feature
  outside the spec. Complexity MUST be justified in the plan or an ADR.
- Domain terms in code MUST match the spec's glossary (envelope, GFA, FAR, OSR, setback,
  right-of-way, sky plane).

Rationale: a 48-hour build cannot afford type bugs or speculative work.

### VI. Small, Traceable Delivery

- Work is driven by Linear tickets: a ticket exists before work starts, moves to In Progress,
  gets checkpoint comments with live links, moves to In Review at PR, and Done only after
  verification or merge.
- Commits MUST be small, atomic, and conventional (`type(scope): summary`), each referencing
  its ticket. No direct commits to `main` during build stages; work happens on a ticket branch.
- The mechanical stage gate (`.claude/hooks/stage-gate.sh`) MUST NOT be bypassed: no app code
  before Stage 6, and only `/advance` moves a stage forward.
- Post-build issues go through `/bug`: Linear bug → failing test → minimal fix → PR.

Rationale: traceability is part of what the submission is judged on.

### VII. AI Usage Audit Trail

- `AI_USAGE.md` MUST record, per stage, which AI tools and models were used, for what, and what
  the AI got wrong and how it was caught.
- Research and planning transcripts MUST be preserved unedited for submission.
- The final write-up is authored by the human; agents may draft notes but not author it.

Rationale: "working with AI" is a judged criterion, and the evidence must be honest.

## Product Constraints

- **Platform:** runs fully in a modern desktop browser via a public link, viewable by anyone
  with the link and no sign-in.
- **Performance:** ≥ 30 fps while orbiting the 3D view on an ordinary laptop with integrated
  graphics; first load under ~5 s on a normal connection.
- **Scope:** one Bangkok zone done properly: **พ.5** (Bangkok Comprehensive Plan B.E. 2556).
  ย.10 is a stretch goal, added only as cited data.
- **Law in force:** Bangkok Comprehensive Plan B.E. 2556, MR 33, MR 55, BMA Building Control
  Ordinance B.E. 2544, and the Building Control Act B.E. 2522 ss. 9–10, as archived on 2026-12-05.
- **Language and units:** English interface; Thai legal text quoted verbatim in rule details;
  metres and m², with plot area also shown in rai-ngan-wah.
- **Deadline:** submission closes 2026-12-07T13:43:07Z. Scope is cut before quality: a
  stretch item is dropped before a core requirement ships half-done.
- **Secrets:** the assignment access key and any credentials MUST NOT be committed or shared.
- **Deploys:** no production deployment without explicit human confirmation each time.

## Development Workflow & Quality Gates

- Stages run in order from `.workflow/state.json`; each stage ends at a hard exit gate and
  advances only via `/advance`.
- Before a story is Done: typecheck clean, lint clean, unit and e2e tests green (fresh output),
  a browser check of the live flow, and a review pass (subagent code review plus a security
  review for anything handling user input or external data).
- Spec, plan, and design (`spec.md`, `plan.md`, `DESIGN.md`) are checked before coding; any
  change in scope goes back through `/revisit`, not silent drift.
- Research goes under `docs/research/` and is registered in `docs/research/INDEX.md`; visual
  references under `docs/research/references/`.

## Governance

- This constitution supersedes other practices in this repo. Where `CLAUDE.md` gives
  operational detail, it MUST stay consistent with this document.
- Amendments: proposed in writing with a reason, approved by the human owner, recorded with a
  version bump (MAJOR: principle removed or redefined; MINOR: principle or section added or
  materially expanded; PATCH: wording only) and the date.
- Compliance: every PR review checks Principles I–IV explicitly; violations block merge unless
  the owner records a justified exception in the PR.

**Version**: 1.0.0 | **Ratified**: 2026-12-05 | **Last Amended**: 2026-12-05
