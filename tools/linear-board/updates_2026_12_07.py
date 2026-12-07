"""Linear changes since the last board build (data fetched 2026-12-07 ~09:00 UTC).

Fetched from Linear on 2026-12-07 ~12:00 UTC through the Linear MCP connection.
Each entry is merged over the stored issue: listed fields replace the stored
ones, and `add_comments` are appended (the build script sorts comments by date).
Run `python3 make_batch.py` to turn this into the next batch-N.json.
"""

ME = "Paryush Kale"


def C(at, body):
    return {"createdAt": at, "author": {"name": ME}, "body": body}


def rel(blocks=(), blockedBy=(), relatedTo=()):
    return {"blocks": list(blocks), "blockedBy": list(blockedBy), "relatedTo": list(relatedTo)}


def meta(status, prio, labels, branch, created, started, completed):
    return {"status": status, "priority": {"name": prio}, "labels": labels, "gitBranchName": branch,
            "createdAt": created, "startedAt": started, "completedAt": completed}


UPDATES = {}

UPDATES["PK-44"] = {"relations": rel(["PK-51", "PK-45"], ["PK-77", "PK-43"], ["PK-57", "PK-58", "PK-111", "PK-93", "PK-35"])}
UPDATES["PK-45"] = {"relations": rel([], ["PK-46", "PK-76", "PK-81", "PK-48", "PK-78", "PK-53", "PK-75", "PK-49", "PK-42", "PK-44"],
                                     ["PK-83", "PK-90", "PK-84", "PK-93", "PK-95", "PK-94", "PK-73", "PK-41", "PK-37", "PK-100", "PK-97", "PK-35"])}
UPDATES["PK-51"] = {"relations": rel([], ["PK-44"], ["PK-60", "PK-59", "PK-42", "PK-100"])}
UPDATES["PK-63"] = {"relations": rel(["PK-64"], ["PK-61"], ["PK-76", "PK-103", "PK-81"])}

UPDATES["PK-99"] = {
    **meta("Done", "Urgent", ["needs-human"], "prayushkale/pk-99-first-submission-deploy-to-cloudflare",
           "2026-12-07T06:56:12.982Z", "2026-12-07T07:47:50.652Z", "2026-12-07T09:44:21.557Z"),
    "relations": rel(),
    "add_comments": [C("2026-12-07T09:44:19.132Z", r'''## First submission confirmed on record ✅

- **Receipt ID:** `GM-E6XMTHUV`
- **Submitted:** `2026-12-07T09:42:08.861Z` (15:12 IST — 43h 59m elapsed, ~4h 01m remaining before `19:13 IST` deadline)
- **Verified via `check_submission`:** On record as latest submission

### Submitted & verified public links
- **Submission Doc:** https://docs.google.com/document/d/1sQ-QiChjv2NQkP5mRbvhyqm94X-cO-gcAp5LIoZTvd0/edit?usp=sharing
- **Live App (Cloudflare Workers, AI + Satellite verified):** https://buildable-bangkok.prayushkale.workers.dev
- **Public Repo (with README + metadata):** https://github.com/prayushkale/general-machines-assignment
- **Résumé PDF:** https://prayush.dev/resume/Prayush_Kale_Resume.pdf
- **Public Read-Only Linear Kanban & Flow Board (78 tickets, 205 comments):** https://buildable-bangkok-board.prayushkale.workers.dev
- **Raw First-Session Transcripts (Cloudflare-hosted so Indian ISPs don't NXDOMAIN `gist.github.com`):**
  - Session 1: https://buildable-bangkok-board.prayushkale.workers.dev/transcripts/session-1
  - Session 2: https://buildable-bangkok-board.prayushkale.workers.dev/transcripts/session-2
  - Session 3: https://buildable-bangkok-board.prayushkale.workers.dev/transcripts/session-3

*Resubmissions remain open until `2026-12-07T13:43:07Z` (19:13 IST) once `PK-100`–`PK-106` land.*''')],
}

UPDATES["PK-100"] = {
    **meta("Done", "Urgent", ["agent: claude", "Improvement"], "prayushkale/pk-100-ui-redesign-impeccable-polish-floating",
           "2026-12-07T08:04:41.270Z", "2026-12-07T08:17:31.384Z", "2026-12-07T09:55:47.321Z"),
    "relations": rel(["PK-105", "PK-104"], [], ["PK-102", "PK-45", "PK-51", "PK-111"]),
    "add_comments": [
        C("2026-12-07T09:01:48.306Z", r'''**Stage 7 (implement) complete → Stage 8 (verify & browser)**

Branch `feat/pk-100-ui-redesign-impeccable` @ `5976d79` (pushed). Preview (local): http://localhost:5176

**Tests**
- Before (RED): 3 unit tests failed, and 2 test files could not load because PlotPanel and stationProvenance did not exist yet.
- After (GREEN): 107 test files, 1,730 tests pass. Typecheck and lint pass.
- Browser (e2e) tests, full suite: 140 passed, 1 failed. The failure is `walk.spec` "the session keeps the view". It passed 12 of 12 times when rerun alone, so it looks like timing under load. The full browser-test run is owned by PK-45.

**Built (AC1–AC7)**
- **First load:** only the "No plot yet" card shows (Draw / Example / Find lot / Search). It also has a phone note and Undo/Redo after Clear. On short screens the search folds behind a button.
- **Plot card:** floats top-left on the map and folds to a summary line ("6,400 m² · พ.5 · 30 m road · Edit"). It shares its spot with the Empty lots card. The rail is Cuts-only.
- **Drawing toolbar:** Confirm, grouped Undo/Redo, a quiet Cancel, corner count and shape hint.
- **Station 500 m:** says where the answer came from: Auto-detected (station named), Estimate, or Set by you.
- **Drawers:** `clamp(500px, 38vw, 720px)`; translations at 16px.
- **Sources:** one "Official copy ↗" link per document.
- **Compare:** 15–16px text, 10/14px padding, "most" tag on the winner, max height 55vh.
- DESIGN.md updated.

**Open for review**
- Should the Plot card fold itself after loading the example or confirming a plot? It folds only by hand today.
- PK-51 corner-editing e2e tests now run at 1440×900.
- `.impeccable/config.json` (outside touches) now ignores 2 false alarms from the design checker.

Next: Stage 8 takes screenshots at 1440 and 375 px and writes the Review Checkpoint.'''),
        C("2026-12-07T09:14:31.815Z", r'''**Stage 8 checkpoint (verify & browser)**

- typecheck ✓ · lint ✓ · Prettier (tracked files) ✓ · unit tests 1730/1730 ✓ · build ✓
- Story e2e specs: 74/74 ✓
- AC1–AC8 walked in the browser at 1440×900, 1280×800, 820×1180 and 375×812, with 0 px sideways overflow. Console has no errors and network has no 4xx/5xx.
- Fixed: the zoomed-out "พ.5 Commercial" label ran under the floating Plot card while drawing. It now centres beside the card. New e2e test (red, then green).
- Open for review: with Compare open at 1440×900, the 55vh table (AC7) lifts the dock over the top-right map controls.

Preview: http://localhost:5176 · Review checkpoint: `docs/reviews/PK-100.md` · Screenshots: `docs/screenshots/PK-100/`'''),
        C("2026-12-07T09:19:43.900Z", r'''**Stage 8 approved → Stage 9 (review & security)**

- Review checkpoint approved: `docs/reviews/PK-100.md`. The Compare height stays at 55vh as AC7 specifies; the dock covering the top-right map controls at 1440×900 is accepted.
- Commits on `feat/pk-100-ui-redesign-impeccable` (pushed): `c2320b0` zone-label fix + screenshots + checkpoint, `17640ac` approval/usage, `89f0a54` advance.
- Screenshots: `docs/screenshots/PK-100/` · Preview: http://localhost:5176'''),
        C("2026-12-07T09:42:17.725Z", r'''**Stage 9 review complete: fixes applied (user approved all recommended)**

Four subagent reviews (spec convergence + UI practice, logic, silent failures, test coverage) and a security pass. Security was clean: UI-only, safe tab links, no secrets.

Fixed:
- **Keyboard focus** no longer drops to the page when the "No plot yet" card and the Plot card swap.
- **"Rail station within 500 m" is never labelled Auto-detected unless the station check actually ran for this plot.** A failed check, or a plot outside the BMA map, shows Estimate.
- **The plot can always be edited.** A paused 3D view, or a crash in the stage or the Plot card, moves the Plot card back to the rail. The Plot card now has its own error boundary.
- **Tablet:** Start over no longer leaves a scrim over the empty card.
- The pill says "what-if" when the zone is unknown.
- Undo/Redo are 44 px tall.
- The first load has an h1.
- No rail flash without WebGL2.
- Dead code removed.
- New e2e tests: focus, the tablet scrim, 1280 corner editing, the phone rail, drawer widths.

Checks: typecheck ✓ · lint ✓ · format ✓ · unit tests 1736/1736 · story e2e specs 99/99.

Decisions:
- AC2 wording above was amended: the card folds when the user collapses it.
- "Official copy ↗" stays on the archived PDF at page 1 (AC6).

Details: `docs/reviews/PK-100.md`.'''),
        C("2026-12-07T09:43:52.156Z", r'''**Stage 9 → 10: advanced**

- Commit `2879ea0`, fix(PK-100): stage 9 review fixes (focus, station provenance, fallbacks), pushed to `feat/pk-100-ui-redesign-impeccable`.
- Checks: typecheck ✓ · lint ✓ · format ✓ · unit tests 1736/1736 · story e2e specs 99/99 · gitleaks clean.
- Preview: http://localhost:5176
- Review Checkpoint and screenshots: `docs/reviews/PK-100.md`, `docs/screenshots/PK-100/`.

Next: Stage 10, Commit, PR & Merge.'''),
        C("2026-12-07T09:45:50.993Z", r'''In Review: PR #80 https://github.com/prayushkale/general-machines-assignment/pull/80

- `pnpm test` 1736/1736 · typecheck, lint, format:check and build clean · this story's e2e specs 99/99 · gitleaks clean
- Review Checkpoint: docs/reviews/PK-100.md (approved 2026-12-07)
- AC4 is partly done: there is no way to go back to the detected value after "Set by you" yet, because it needs `src/state` (logged in docs/ASSUMPTIONS.md)'''),
        C("2026-12-07T09:55:49.079Z", r'''Merged: PR #80 https://github.com/prayushkale/general-machines-assignment/pull/80 (merge commit 79469be)

- Rebased onto PK-101/102/103. Two e2e conflicts were resolved: PK-100's blank-load expectations were kept, and PK-102's `vacant.spec.ts` now closes Empty lots, where the lots stay on the map, then draws from the "No plot yet" card.
- After the rebase: `pnpm test` 1780/1780; typecheck and lint clean; the 15 overlapping e2e specs 117/117.'''),
    ],
}

UPDATES["PK-101"] = {
    **meta("Done", "High", ["agent: claude", "Improvement"], "prayushkale/pk-101-default-to-recommend-one-building-type",
           "2026-12-07T08:04:44.843Z", "2026-12-07T08:17:23.861Z", "2026-12-07T09:13:20.528Z"),
    "relations": rel([], [], ["PK-102"]),
    "add_comments": [
        C("2026-12-07T09:07:35.537Z", r'''**Stage 9 (review & security) complete → Stage 10 (commit, PR & merge)**

Spec convergence check + independent code review (subagents). Security / React checks not applicable (no Worker, API, auth, input or UI source changes).

Fixed, each with a regression test that fails on the previous code:
- **Critical C1:** a design card clicked while "Recommend one" (or a worker) was still evaluating was undone when the result arrived. Results now keep the card shown at that moment.
- **Important I1:** every restored session (refresh / share link) counted as a user pick, so the card stopped following the best design. Now the saved card counts as a pick only when it differs from the best design.
- **Important I2:** after an undo, a new plot could reuse an older plot's key and inherit its pick. The pick is now cleared whenever the plot changes.

Accepted and logged in `docs/ASSUMPTIONS.md`: sessions saved before PK-101 keep the old Podium + tower card as a pick; a picked card stays across building-type changes even if it fails there; undo doesn't remember an earlier plot's pick.

Checks: typecheck ✓ · lint ✓ · `pnpm test` 1,733 passed · story e2e (`designs.spec.ts`, `session.spec.ts`) 12 passed · gitleaks: no leaks.

Commit: `fa509f3` on `feat/pk-101-default-recommend-one` · Review checkpoint: `docs/reviews/PK-101.md` · Preview: http://localhost:5180'''),
        C("2026-12-07T09:09:59.892Z", r'''In Review. PR: https://github.com/prayushkale/general-machines-assignment/pull/78

- New plots and the Ratchadamri example now start on Recommend one, and the highlighted card is the feasible design with the most floor area. A card the user clicks stays on that plot.
- `pnpm test` 1,733 passed · typecheck, lint and build clean · story e2e 12/12 · browser checks at 1440/375 px with 0 console errors.
- Review Checkpoint (approved): docs/reviews/PK-101.md · screenshots: docs/screenshots/PK-101/'''),
        C("2026-12-07T09:13:24.296Z", r'''Merged: https://github.com/prayushkale/general-machines-assignment/pull/78 (squash commit `70d8825` on main). After rebasing onto the latest main, typecheck, lint and `pnpm test` passed (1,755/1,755).'''),
    ],
}

UPDATES["PK-102"] = {
    **meta("Done", "High", ["agent: claude", "Improvement"], "prayushkale/pk-102-map-3d-visibility-fixes-opaque-satellite",
           "2026-12-07T08:04:47.952Z", "2026-12-07T08:17:28.869Z", "2026-12-07T09:42:57.811Z"),
    "relations": rel(["PK-106"], [], ["PK-103", "PK-101", "PK-100"]),
    "add_comments": [
        C("2026-12-07T09:06:38.412Z", r'''Stage 7 (TDD) done → now Stage 8 (verify & browser).

- Branch `feat/pk-102-map-visibility-fixes` pushed at `1cf1320`
- Unit tests: 7 new failed first (RED), now passing; full suite 1721/1721
- E2E tests: new `tests/e2e/vacant.spec.ts` (AC1, AC2), opacity checks in `neighbours.spec.ts` (AC3), plus the satellite and draw specs: 18/18
- Typecheck, lint and format checks clean
- What changed: amber `#f59e0b` lots at 0.55 with a solid 2.5 px border over Satellite; lots hidden while drawing; Neighbours Solid 1.0 and Ghost 0.5
- Lint fix: `String()` on MapLibre's paint-value type made lint run for over 20 minutes. Now typed as `unknown`, and lint takes 10 s.
- Open assumptions are logged in `docs/ASSUMPTIONS.md`
- Preview (Stage 8): http://localhost:5175'''),
        C("2026-12-07T09:19:18.327Z", r'''**Stage 8 (verify & live browser audit) done → Stage 9 (review & security)**

Review Checkpoint approved by the user (2026-12-07): [docs/reviews/PK-102.md](https://github.com/prayushkale/general-machines-assignment/blob/feat/pk-102-map-visibility-fixes/docs/reviews/PK-102.md)

**Automated checks (fresh run)**
- `pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm build` ✓
- `pnpm test`: 105 files, 1721 tests passed
- Story e2e (`vacant.spec.ts`, `neighbours.spec.ts`): 6/6 passed

**Live browser (Chrome, 1440 px + 375 px), read back from the map's layers**
- AC1: lots go ochre on Map, amber over Satellite, and back to ochre on Map
- AC2: lots hidden while drawing, back on both Cancel and Confirm
- AC3: Solid opacity 1, Ghost 0.5 with outlines, Off hidden
- Console: no app errors (only the existing favicon 404 and OpenFreeMap shield warnings)

**New limitation logged:** the Empty lots card stays open while drawing, even though its lot is hidden. This is outside AC2 and would be a possible follow-up `/feature`.

Screenshots: [docs/screenshots/PK-102/](https://github.com/prayushkale/general-machines-assignment/tree/feat/pk-102-map-visibility-fixes/docs/screenshots/PK-102)
Commits: `ea6a6c7` (stage 8 work), `cfb60a9` (advance) on `feat/pk-102-map-visibility-fixes`
Preview: http://localhost:5175 (local)'''),
        C("2026-12-07T09:28:33.940Z", r'''**Stage 9 (review & security) complete → Stage 10 (commit, PR & merge)**

- Spec convergence: AC1–AC4 of spec 004 §S3 all met, no drift.
- Independent review (code-reviewer + silent-failure-hunter): 0 Critical, 2 Important (test gaps), 4 Nits.
- Security audit: not needed (no Worker/API/DB/auth/user-input changes).
- Fixed (commit `9d23d02`):
  - New e2e test: lots come back after **Confirm plot**. Shown to fail when the restore is broken.
  - The lots read-back now checks the border colour/width and that all three layers exist (2 new unit tests).
  - An unreadable neighbours opacity now reads `error`.
  - The lots restyle has its own error guard in `drawSatellite`.
- Accepted limitation: a rejected lot/neighbours style counts toward the basemap later-error limit. Pre-existing, not reachable today, and logged in docs/ASSUMPTIONS.md.
- Checks: typecheck + lint exit 0 · `pnpm test` 1723/1723 · this story's e2e 7/7.
- Branch: `feat/pk-102-map-visibility-fixes` @ `fbba0f2` (pushed) · Review Checkpoint: `docs/reviews/PK-102.md` · Preview (local): http://localhost:5175'''),
        C("2026-12-07T09:32:01.037Z", r'''PR opened, now In Review: https://github.com/prayushkale/general-machines-assignment/pull/79

- AC1–AC4 verified: 1,723 unit tests, 7/7 story e2e specs, and a live browser read-back at 1440 px and 375 px
- The Review Checkpoint `docs/reviews/PK-102.md` is approved
- Stage 9 review fixes are included; gitleaks found no leaks'''),
        C("2026-12-07T09:42:59.349Z", r'''Merged to main: https://github.com/prayushkale/general-machines-assignment/pull/79

After rebasing onto the latest main (which includes PK-101 and PK-103), `pnpm typecheck`, `pnpm lint` and `pnpm test` (105 files / 1,761 tests) all passed.'''),
    ],
}

UPDATES["PK-103"] = {
    **meta("Done", "High", ["agent: claude", "Improvement"], "prayushkale/pk-103-street-level-walk-3×-faster-movement-with",
           "2026-12-07T08:04:51.197Z", "2026-12-07T08:17:26.224Z", "2026-12-07T09:02:41.632Z"),
    "relations": rel([], [], ["PK-63", "PK-102"]),
    "add_comments": [
        C("2026-12-07T09:00:42.210Z", r'''Stage 10: PR opened → https://github.com/prayushkale/general-machines-assignment/pull/77

- AC1–AC5 checked (AC3 via MapLibre's `calculateCameraOptionsFromCameraLngLatAltRotation`, the equivalent of Mapbox `FreeCameraOptions`)
- `pnpm typecheck && pnpm lint && pnpm test` → 1,739 / 1,739; `tests/e2e/walk.spec.ts` → 10 / 10
- gitleaks: no leaks · Review Checkpoint `docs/reviews/PK-103.md` approved by the user
- CI is disabled for the parallel run, so no checks report; merge check runs locally via `story.sh merge`.'''),
        C("2026-12-07T09:02:43.182Z", r'''Merged → https://github.com/prayushkale/general-machines-assignment/pull/77

Rebased on the latest `origin/main`, then `pnpm typecheck && pnpm lint && pnpm test` re-ran: 105 files, 1,739 / 1,739 passed.'''),
    ],
}

UPDATES["PK-104"] = {
    **meta("Done", "Urgent", ["agent: claude", "Feature"], "prayushkale/pk-104-cut-row-hover-leader-line-and-3d-envelope",
           "2026-12-07T08:05:11.688Z", "2026-12-07T10:09:30.899Z", "2026-12-07T10:30:05.089Z"),
    "relations": rel([], ["PK-100"], ["PK-108"]),
    "add_comments": [C("2026-12-07T10:30:06.823Z", r'''Merged by autopilot: https://github.com/prayushkale/general-machines-assignment/pull/85

- Review Checkpoint (self-approved by autopilot): `docs/reviews/PK-104.md`
- Screenshots: `docs/screenshots/PK-104/`. Desktop shots for each cut (setback, height-plane, floor-area, open-space), a non-geometric row, the tablet rail sheet, and mobile.
- Verification: typecheck, lint and 1824/1824 unit tests after rebase; `leader.spec.ts`, `envelope.spec.ts` and `rules.spec.ts` 15/15.
- Stage 9 review: 0 Critical; 2 Important, both fixed (hover vs focus clash; tests for the highlight lifecycle).
- For a human to look at: the highlight strength (38 %), and the leader crossing over the floating Plot card. Setback lights the walls; Floor-area on a high-rise plot lights the roof. On phones the leader hides, because the stage is off screen while the cuts are visible.
- Follow-up: PK-108, a flaky Envelope.test.tsx test that fails under full-suite load. Not caused by this story.''')],
}

UPDATES["PK-105"] = {
    **meta("Done", "High", ["agent: claude", "Feature"], "prayushkale/pk-105-in-app-google-maps-street-view-floating",
           "2026-12-07T08:05:16.562Z", "2026-12-07T10:09:42.066Z", "2026-12-07T10:29:05.412Z"),
    "relations": rel(["PK-106"], ["PK-100"], ["PK-110"]),
    "add_comments": [
        C("2026-12-07T10:09:43.657Z", r'''Autopilot started this Story.
- Branch: `feat/pk-105-google-maps-embed-card`
- Preview: http://localhost:5174 (Stage 8)'''),
        C("2026-12-07T10:29:07.094Z", r'''Merged by autopilot: https://github.com/prayushkale/general-machines-assignment/pull/84

- Review Checkpoint: `docs/reviews/PK-105.md` (autopilot self-approval)
- Screenshots: `docs/screenshots/PK-105/` (desktop.png, mobile.png, the expanded Satellite view, and keyless builds)
- Evidence: typecheck, lint and build green; 1800 unit tests; e2e map-links + satellite 5/5; browser check at 1440 and 375 px with 0 console errors and 0 HTTP ≥ 400.
- Stage 9: 0 Critical; 5 Important found and all fixed.

**Human follow-up:** no real key exists yet, so the card stays hidden and the app shows the keyless links. To turn the card on, follow the Human Action Card `docs/guides/google-maps-embed-key.md`: create an Embed key locked to our websites and to the Maps Embed API, then add it to `.env.local` and to the `VITE_GOOGLE_MAPS_KEY` GitHub repository secret. After that, check Street View faces the plot's frontage. Also decide whether the 375 px card covering the control column is acceptable.'''),
    ],
}

UPDATES["PK-106"] = {
    **meta("Done", "High", ["agent: claude", "Feature"], "prayushkale/pk-106-manual-empty-lots-review-curation-flow",
           "2026-12-07T08:05:33.684Z", "2026-12-07T10:29:48.104Z", "2026-12-07T10:58:17.880Z"),
    "relations": rel([], ["PK-102", "PK-105"], ["PK-112", "PK-111", "PK-110"]),
    "add_comments": [C("2026-12-07T10:58:19.447Z", r'''Merged by autopilot: https://github.com/prayushkale/general-machines-assignment/pull/86

- Review Checkpoint (self-approved): `docs/reviews/PK-106.md`
- Screenshots: `docs/screenshots/PK-106/` (desktop.png at 1440 px, mobile.png at 375 px, desktop-preview-card.png, desktop-filter-free.png)
- Evidence:
  - Typecheck, lint and build pass.
  - 1862 unit tests pass after the rebase.
  - e2e `lot-review.spec.ts` passes 4/4.
  - `pnpm lots:apply` was run for real against the data, which was then restored.
  - Stage 9 found 3 Important issues, all fixed: key auto-repeat, decisions now keyed by OSM way, and a visible message when saving fails.

**Human follow-ups**
1. Run the review itself:
   - Open `/?review-lots=1` and triage the 66 lots.
   - Export the result, then run `pnpm lots:apply <file>` and commit `public/data/`.
   - Until then, the app still shows "Possibly vacant (OpenStreetMap), not checked on site".
2. Check the panel's embedded preview with a real Maps Embed key. Only a dummy key and a stubbed embed were tested.
3. Consider a follow-up: over Satellite, the opaque amber lot fill hides the ground. An outline-only look during review would fix that.''')],
}

UPDATES["PK-107"] = {
    "title": "Auto-deploy buildable-bangkok to Cloudflare on every push to main",
    **meta("Done", "No priority", ["agent: claude"], "prayushkale/pk-107-auto-deploy-buildable-bangkok-to",
           "2026-12-07T09:49:28.062Z", "2026-12-07T09:49:28.172Z", "2026-12-07T09:51:43.261Z"),
    "relations": rel(),
    "description": r'''Every merge or push to `main` now builds the app and deploys it to Cloudflare Workers automatically, with no manual "DEPLOY" step.

This is a user decision (2026-12-07) that overrides the manual-deploy gate in CLAUDE.md §6 for pushes to `main`.

**Scope**

* Only `.github/workflows/deploy.yml` changes. It triggers on `push` to `main` plus a manual "Run workflow" with no confirmation prompt.
* Steps: install → `pnpm exec vite build` (with `VITE_ESRI_KEY`) → `pnpm exec wrangler deploy`.
* Typecheck, lint and tests stay out of GitHub. They run locally. `ci.yml` stays disabled.
* `ANTHROPIC_API_KEY` stays a Cloudflare Worker secret and is not touched.

**Done when**

* The deploy run that the merge triggers succeeds.
* [https://buildable-bangkok.prayushkale.workers.dev/](<https://buildable-bangkok.prayushkale.workers.dev/>) returns 200.
* `/api/ai` still returns `{"enabled":true}`.''',
    "add_comments": [C("2026-12-07T09:51:41.093Z", r'''Done and verified.

- PR: https://github.com/prayushkale/general-machines-assignment/pull/81 (squash-merged as `dcc3012`)
- Deploy run triggered by the push: https://github.com/prayushkale/general-machines-assignment/actions/runs/47794039052 (success: install, vite build, Wrangler deploy)
- Worker version: `80736f60-fc2d-482d-9d97-c559d5779e2f`
- https://buildable-bangkok.prayushkale.workers.dev/ → 200
- `/api/ai` → `{"enabled":true}`
- `ci.yml` is still disabled. `production` has no required reviewers and allows only `main`.''')],
}

UPDATES["PK-108"] = {
    "title": 'Flaky unit test: Envelope.test.tsx "shows a loading chip until the basemap and the city arrive, then the 3D view" (update not yet called)',
    **meta("Backlog", "Low", ["agent: claude", "Bug"], "prayushkale/pk-108-flaky-unit-test-envelopetesttsx-shows-a",
           "2026-12-07T10:22:36.233Z", None, None),
    "relations": rel([], [], ["PK-104"]),
    "description": r'''Seen while building PK-104. In the full `pnpm test` run, this test fails about 1 run in 4. It passes 12 out of 12 runs when the file runs alone.

Failure: `expect(update).toHaveBeenCalled()` at `src/ui/Envelope.test.tsx:186`. The Recentre button can show up before Stage's passive effect calls `stageMap.update`, so `findByRole` can return too early when the machine is busy.

Likely fix: wrap the assertion in `await waitFor(() => expect(update).toHaveBeenCalled())`.

>>> Agent notes

Found under load on branch feat/pk-104-cut-hover-leader-line. It looks like a timing race: React runs all passive effects together after the commit, so a DOM poll can land between the commit and those effects. Not caused by PK-104. That story only adds effects in StageOverlays (Leader), which don't touch `update`.

>>>''',
}

UPDATES["PK-109"] = {
    "title": "Lint: ignore the local .gemini/ folder so plain `pnpm lint` passes",
    **meta("Backlog", "Low", ["agent: claude", "Bug"], "prayushkale/pk-109-lint-ignore-the-local-gemini-folder-so",
           "2026-12-07T11:28:46.615Z", None, None),
    "relations": rel(),
    "description": r'''## Problem

`pnpm lint` fails on main with 507 errors. Every error comes from `.gemini/skills/impeccable/`, a local folder that git does not track. It holds tool files, not app code.

The app itself is clean. Lint passes when that folder is skipped (`pnpm lint --ignore-pattern '.gemini/'`), and so do typecheck, the unit tests (1,862) and the build. This was checked on 2026-12-07 before the run-3 deploy.

## Why it matters

The merge check before every story (`pnpm typecheck && pnpm lint && pnpm test`) fails on any machine that has a `.gemini/` folder. Autopilot would then park stories for a reason that has nothing to do with the story.

## Fix

Add `.gemini/` to the ignore list in `eslint.config.js`, next to `.agents/`. Add it to `.prettierignore` as well, the same way. Consider also adding `.gemini/` to `.gitignore`.

## Acceptance criteria

- [ ] A plain `pnpm lint` passes on main while a `.gemini/` folder is present.
- [ ] `pnpm format:check` does not look inside `.gemini/`.

>>> Agent notes

* Same fix as `.agents/` in PR #82 (`eslint.config.js` ignores block, `.prettierignore`).
* Example errors: `no-undef` ('window', 'Worker', 'DOMMatrix'), `require-yield`, `no-useless-escape` in minified files under `.gemini/skills/impeccable`.
* Small chore, touches only config files. Run through `/bug` or as a story on a `chore/` branch.

>>>''',
}

UPDATES["PK-110"] = {
    "title": "Apply the reviewed empty lots (25 Free of 66, reviewed 2026-12-07)",
    **meta("Done", "No priority", ["agent: claude"], "prayushkale/pk-110-apply-the-reviewed-empty-lots-25-free-of",
           "2026-12-07T11:33:44.435Z", "2026-12-07T11:33:44.476Z", "2026-12-07T11:42:39.601Z"),
    "relations": rel([], [], ["PK-106", "PK-105", "PK-111"]),
    "description": r'''## What

The user reviewed all 66 empty lots in `?review-lots=1` and exported the ones they marked Free, 25 lots in all (`verifiedAt` 2026-12-07T11:32:01Z). The app should show only those 25.

The file is applied exactly as exported, with no edits, using `pnpm lots:apply` (PK-106). The script replaces `public/data/vacant-lots.geojson` and updates that file's manifest entry (count, bytes, sha256, reviewedAt).

## Acceptance criteria

- [X] `public/data/vacant-lots.geojson` holds exactly the 25 exported lots, unchanged.
- [X] The `manifest.json` entry for the lots file matches the new file.
- [X] Typecheck, lint and unit tests pass.
- [X] After the deploy, the live site lists 25 empty lots.

Merged in PR #89 and deployed by [run 47812555662](<https://github.com/prayushkale/general-machines-assignment/actions/runs/47812555662>). Live check: `/data/vacant-lots.geojson` serves 25 lots, the review shows "Lot 1 of 25", the real Google satellite embed renders with the Maps key, and the console shows no errors.

Goes out in the same deploy as the new `VITE_GOOGLE_MAPS_KEY` build secret (PK-105).''',
    "add_comments": [C("2026-12-07T11:43:09.389Z", r'''Deployed and verified (2026-12-07).

- Merged as PR #89 (commit 1666edb). The automatic "Deploy to Cloudflare" run 47812555662 passed in 40 s.
- Live site: https://buildable-bangkok.prayushkale.workers.dev
- Live `/data/vacant-lots.geojson` is byte-identical to main's copy: 25 lots, sha256 216a07432c4c…''')],
}

UPDATES["PK-111"] = {
    "title": "Keep the reviewed empty-lots export in the repo (audit trail for PK-110)",
    **meta("Done", "No priority", ["agent: claude"], "prayushkale/pk-111-keep-the-reviewed-empty-lots-export-in",
           "2026-12-07T11:44:52.095Z", "2026-12-07T11:44:52.182Z", "2026-12-07T11:47:42.978Z"),
    "relations": rel([], [], ["PK-44", "PK-100", "PK-106", "PK-110"]),
    "description": r'''The `?review-lots=1` export from the 2026-12-07 review (`vacant-lots-reviewed-2026-12-07.geojson`) was applied in PK-110, but the file itself was never committed. This story commits it, so anyone can see what the review decided.

## Done when

* The export is committed at `docs/reviews/lots/vacant-lots-reviewed-2026-12-07.geojson`, unchanged.
* The pull request is merged to main and the automatic Cloudflare deploy passes.

The app does not change. It still reads `public/data/vacant-lots.geojson`.''',
    "add_comments": [C("2026-12-07T11:47:46.674Z", r'''Merged and deployed (2026-12-07).

- PR #90 was squash-merged as 1154f0d. Typecheck, lint and 1,862 unit tests passed after rebasing onto main.
- The automatic "Deploy to Cloudflare" run 47813431073 passed in 43 s.
- Live site: https://buildable-bangkok.prayushkale.workers.dev returns 200. Live `/data/vacant-lots.geojson` matches main (sha256 216a07432c4c…).
- Old worktrees for PK-44, PK-100 and PK-110 are removed.''')],
}

UPDATES["PK-112"] = {
    "title": "Sync the public Linear board and keep its build kit in the repo",
    **meta("In Progress", "No priority", ["agent: claude"], "prayushkale/pk-112-sync-the-public-linear-board-and-keep-its",
           "2026-12-07T11:57:11.896Z", "2026-12-07T11:57:11.997Z", None),
    "relations": rel([], [], ["PK-99", "PK-111", "PK-106"]),
    "description": r'''The public read-only board (https://buildable-bangkok-board.prayushkale.workers.dev) is out of date. It stops at PK-106 and still shows PK-99 to PK-106 as In Progress or Todo. Its build script and data exist only in a temporary agent folder outside the repo.

## Done when

* The board kit lives in the repo at `tools/linear-board/`: build script, data batches, transcripts and the wrangler config. Data batches are redacted before they are committed.
* A new data batch brings every issue changed since the last build up to date (status, dates, relations, new comments), and adds PK-107 to PK-112.
* `index.html` is rebuilt, and the transcript pages are unchanged.
* The PR is merged. The user runs the board deploy (the stage gate blocks agent deploys), and the live board shows the new data.

The app does not change.''',
}
