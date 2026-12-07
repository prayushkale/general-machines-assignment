# Spec 004: Post-Review Polish, UI Redesign & Empty-Lots Curation

> Created 2026-12-07 from a `/grill-me` session (all design decisions confirmed by the user in chat). Feature Requests after Stage 5, sliced into 1 consolidated UI/Impeccable story plus 6 individual work items.
> Linear project: **General Machines Assignment** (`PK`). Backlog order = priority order (`.workflow/backlog.json`).

## Global rules for every story in this spec

- **Design language:** Preserve the "Carved Air" identity in `DESIGN.md` (cool concrete `#F7F8F6`, IBM Plex + IBM Plex Sans Thai Looped, red `--limit` law line). Story **S1** runs the local Impeccable skill (`.gemini/skills/impeccable/SKILL.md`) to overhaul layout, hierarchy, drawers, compare table, and polish, and updates `DESIGN.md` accordingly. Subsequent UI stories must follow the updated `DESIGN.md`.
- **Styling:** CSS Modules + `src/styles/tokens.css`. No Tailwind.
- **Motion & Accessibility:** Every animation respects `prefers-reduced-motion`; keyboard reachable; visible `:focus-visible`; ≥ 44 px touch targets; WCAG AA contrast; status never communicated by colour alone.
- **No secrets in client code:** Any client key (`VITE_GOOGLE_MAPS_KEY`, like `VITE_ESRI_KEY`) is public + HTTP-referrer-restricted and optional; when absent, the feature degrades gracefully to new-tab links rather than showing broken or blank UI.
- **Honest data accounting:** Clearly distinguish auto-detected data from estimates/manual overrides and label how empty lots were verified.
- **Verification:** Unit tests (Vitest) + Playwright E2E specs for every user-visible flow; `pnpm typecheck && pnpm lint && pnpm test` green before merge, plus story-scoped Playwright specs and 1440 / 375 px screenshots for UI stories.

---

## S1 — UI Redesign & `/impeccable` Polish · Urgent · `ui: true`

**Mandatory skill:** Load and follow `.gemini/skills/impeccable/SKILL.md` (including `impeccable context`, `reference/polish.md` / `reference/layout.md` / `reference/typeset.md`, and `reference/craft-floor.md` before any UI edit, plus visual screenshot verification via Playwright / `impeccable shot`). Keep the "Carved Air" colour palette, IBM Plex + Thai Looped typography, and red `--limit` law line while redesigning layout, component hierarchy, spacing, drawers, and typography.

### Acceptance Criteria

- **AC1 — Deduplicated first-load empty state:** On first visit (no saved plot, WebGL2 available), action buttons ("Draw a plot", "Try the Ratchadamri example", "Find an empty lot", and Place Search) appear **only** inside the single centered welcome card on the map. The left Cuts sidebar stays hidden/collapsed until a plot exists or drawing starts, and the floating Plot Controls card stays hidden until a plot exists or drawing starts. (When WebGL2 is unavailable, keep Plot actions accessible in the fallback layout so the tool remains usable.)
- **AC2 — Layout overhaul (Cuts visible with zero scrolling past inputs):**
  - Left sidebar is dedicated exclusively to **The Cuts**, sticky **Result line** (with "Show what the law removes" toggle), and **Assumptions** bar.
  - Plot controls (Describe in words, Place Search, Draw/Edit, Area, Zone & Zone rules override, Road edge/width, Rail station within 500 m, Building type) move to a **collapsible floating card on the top-left of the map stage**.
  - Once a plot is confirmed, the floating Plot Controls card can collapse to a compact, scannable summary pill (e.g. `6,400 m² · พ.5 · 30 m road · Edit`) so the 3D stage stays unobstructed, and expands cleanly on click.
  - **Shared top-left slot:** Opening `LotFinderCard` ("Find an empty lot") automatically collapses/hides the floating Plot Controls card (and vice versa) so two floating cards never overlap.
- **AC3 — Redesigned Draw / Plot action bar:** While drawing (`draw.mode === "drawing"`), the top-left floating card renders a clean, well-spaced Drawing toolbar separating the primary `Confirm plot` button, grouped `Undo` / `Redo` controls, and subtle `Cancel` action with generous spacing, clear corner count, and parallelogram hint — never cramped together.
- **AC4 — Station within 500 m provenance indicator:** Under `Rail station within 500 m`, always display an explicit provenance label:
  - Auto-detected from `stations-500m.geojson` (or verified preset): `"Auto-detected from BMA 500 m station map"` (naming the station when known, e.g., `BTS Chit Lom`).
  - Station map unavailable or not yet read: `"Estimate (station map unavailable — verify on map)"`.
  - User toggled manually: `"Set by you"` (with a subtle option to revert to the detected value when available).
- **AC5 — Wider, readable right drawers (all drawers):** Expand right-side drawer width across `RuleDrawer`, `SourcesDrawer`, `ChecklistDrawer`, `AssumptionsDrawer`, and `AskDrawer` from `440px` to `clamp(500px, 38vw, 720px)` on desktop (≥ 1/3 viewport width; full width on mobile). In `RuleDrawer` and `SourcesDrawer`, bump the English translation text from muted caption sizing to crisp body typography (`1rem`, `line-height: 1.6`, `--ink` / `--ink-2` contrast) and ensure `Evidence` crops scale cleanly to the wider panel.
- **AC6 — Deduplicated Sources drawer links:** In `SourcesDrawer`, remove the per-clause `Official copy ↗` link and show **one** `Official copy ↗` link (opening the archived source PDF starting at page 1, i.e., `sourcePageUrl(source.id, 1)`) at the top of each source document section header. Keep `Open source document, page N ↗` on each individual clause.
- **AC7 — Readable Compare table:** Upgrade `CompareTable` typography from 13 px caption to `0.9375rem–1rem`, add generous cell padding (`10px 14px`), clear visual hierarchy (headers, alternating subtle row dividers, winning-value emphasis), and comfortable vertical room (`max-height: 55vh`).
- **AC8 — Responsive, accessible & documented:** Update `DESIGN.md` to reflect the new layout and drawer sizing; verify desktop 1440×900, 1280×800, tablet, and mobile 375×812 with zero horizontal overflow; Playwright tests updated and green.

---

## S2 — Default to "Recommend one" (building type & winning design) · High · `ui: false`

### Acceptance Criteria

- **AC1 — Default building type:** Set default `buildingType` to `"recommend"` in `EMPTY_SCENARIO` (`src/state/store.ts`) for all newly drawn / adopted plots **and** in `src/data/presets.json` for the Ratchadamri example.
- **AC2 — Auto-select winning design typology:** When a plot (drawn, adopted, or example) finishes its initial evaluation (or switches to a scenario where the current `selectedDesign` is not yet user-picked for this plot), automatically select the highest-floor-area feasible design card (`Slab` / `Podium + tower` / `Stepped terraces`, tie-breaking on use-area after parking per `recommend.ts`) instead of always hardcoding `podium-tower`.
- **AC3 — Preserve explicit user choice:** Once the user clicks a specific design card (e.g. `Slab`), keep their manual selection across what-if tweaks on the same plot (such as road width or assumption changes).
- **AC4 — Tests updated:** Update unit tests (`store.test.ts`, `presets.test.ts`, etc.) and Playwright specs to reflect the new defaults while keeping all existing legal-rule calculations verified.

---

## S3 — Map & 3D visibility fixes (Satellite lots, Draw mode, Neighbours Solid/Ghost) · High · `ui: true`

### Acceptance Criteria

- **AC1 — Satellite vacant-lot visibility:** When Satellite base layer is active (`baseLayer === "satellite"`), boost vacant-lot polygon fill opacity and contrast (e.g. bright amber `#f59e0b` at `0.55` fill opacity + crisp `2.5 px` border) so empty lots are immediately visible over aerial imagery; revert to the subtle map styling (`--settle` ochre) when returning to Map view.
- **AC2 — Hide vacant lots while drawing:** Whenever `draw.mode === "drawing"`, set visibility of `vacant-lots-fill`, `vacant-lots-line`, and `vacant-lots-selected` to `"none"` so pre-drawn OSM empty-lot polygons do not visually clutter or appear clickable while placing plot corners. Restore visibility automatically once drawing confirms or cancels.
- **AC3 — Neighbours Solid = 100%, Ghost = 50%:** Update `src/map/siteLayers.ts` so:
  - `Neighbours: Solid` renders surrounding 3D buildings completely opaque (`fill-extrusion-opacity: 1.0`).
  - `Neighbours: Ghost` renders surrounding 3D buildings semi-transparent (`fill-extrusion-opacity: 0.5`, matching what Solid previously showed) with footprint outlines visible.
  - `Neighbours: Off` continues to hide extrusions and outlines.
- **AC4 — Tests:** Unit tests in `siteLayers.test.ts` and `vacantLayers.test.ts` + Playwright visual/layer checks cover all three fixes.

---

## S4 — Street-level walk: faster movement + game-style mouse look (yaw & pitch) · High · `ui: true`

### Acceptance Criteria

- **AC1 — Faster movement + sprint:** Increase `WALK.speedMps` in `src/map/walk.ts` from `4` m/s to `12` m/s (3× faster) and support holding `Shift` to move at `24` m/s. Keep zone boundary clamping (`clampToZone`).
- **AC2 — Pitch & yaw mouse-look:** Extend `WalkPose` with vertical `pitchDeg` (default `0°` looking horizontally, clamped cleanly e.g. `-35°` down to `+75°` up so users can inspect tall buildings from the sidewalk).
- **AC3 — Click-and-drag look on canvas:** While in Street-level walk mode, clicking and dragging horizontally rotates `heading` (360° yaw) and dragging vertically adjusts `pitchDeg` (look up into the sky / down toward the road). Use MapLibre `FreeCameraOptions` (`lookAtPoint` / orientation) so looking upward past MapLibre's default 85° ground-pitch cap works smoothly without clipping or snapping back.
- **AC4 — HUD & accessibility:** Update `WalkPad` controls/instructions to mention dragging to look around and holding `Shift` to move faster; keep keyboard WASD/Arrow controls and `Esc` to exit working seamlessly.
- **AC5 — Tests:** Unit tests in `src/map/walk.test.ts` cover new speed, sprint multiplier, and pitch/yaw clamping; Playwright E2E verifies entering walk mode, drag-looking up, and faster movement.

---

## S5 — Cut-row hover leader line & 3D envelope face highlight · Urgent · `ui: true`

*Depends on: **S1** (final left Cuts sidebar layout).*

### Acceptance Criteria

- **AC1 — Geometric cut hover state:** Hovering or keyboard-focusing any of the 4 geometric cut rows in `CutList` (`setback`, `height-plane`, `floor-area`, `open-space`) propagates the active hovered cut key (`hoveredCut`) to the 3D stage.
- **AC2 — 3D geometry highlight:** In `src/map/threeLayer.ts`, highlight the governed 3D envelope face/plane/strip for the hovered cut in `--limit` red emphasis (e.g. setback walls/strip for `setback`, sloped 2:1 roof plane for `height-plane`, horizontal cap/top plane for `floor-area`, ground open-space area for `open-space`).
- **AC3 — Live SVG leader line:** Draw a crisp `1 px` `--limit` SVG leader line (with small circular anchor dots at both ends) spanning from the right edge of the hovered cut row to the projected 2D screen coordinates of the governed 3D target centroid, updating every animation frame (`stageMap.onFrame`) while hovering/orbiting.
- **AC4 — Non-geometric rows stay clean:** Hovering non-geometric test/settle rows (`road-frontage`, `use-in-zone`, `building-class`, `far-bonus`) applies normal row hover styling only and draws no leader line.
- **AC5 — Motion & cleanup:** Respects `prefers-reduced-motion` (leader appears immediately with no draw animation); clears cleanly on mouseleave / blur / drawer open / plot clear; pointer-events disabled on the SVG overlay so it never blocks map interaction.
- **AC6 — Tests:** Unit/component tests verify hover/focus emits the right cut key and hides leader for non-geometric rows; Playwright test verifies the SVG leader renders between a hovered Cut row and the stage.

---

## S6 — In-app Google Maps & Street View floating preview card · High · `ui: true`

*Depends on: **S1** (new floating chrome / Impeccable visual language).*

### Acceptance Criteria

- **AC1 — Floating in-app preview card:** Clicking `Google Maps` or `Street View` on the stage opens a floating, closeable preview card anchored near the bottom-right / side of the stage (closed by default so the 3D view stays clear), directly on the chosen tab (`Satellite` or `Street View`).
- **AC2 — Tab switching, resize & auto-update:** The card includes a `[Satellite | Street View]` segmented switch, a compact/expanded size toggle (e.g. `360×280` ↔ `560×420`), an `"Open in new tab ↗"` pop-out link, and a Close (`×` / `Esc`) button. Changing, editing, or adopting a plot automatically updates the embedded map/panorama coordinates and street-facing heading.
- **AC3 — Google Maps Embed API + keyless fallback:**
  - When `VITE_GOOGLE_MAPS_KEY` is configured, render Google's official Maps Embed API (`https://www.google.com/maps/embed/v1/view` for Satellite and `/v1/streetview` for Street View, free unlimited tier).
  - When `VITE_GOOGLE_MAPS_KEY` is **not** set, gracefully fall back to direct new-tab links (`MapLinks` behavior) with zero broken iframes or console errors.
- **AC4 — Security, CSP, ADR & Human Action Card:**
  - Add `frame-src https://www.google.com` to `public/_headers`.
  - Document `VITE_GOOGLE_MAPS_KEY` in `.env.example` and amend `docs/adr/001-static-client-only-app-on-cloudflare.md`.
  - Write Human Action Card `docs/guides/google-maps-embed-key.md` explaining how to create a free HTTP-referrer-restricted Google Maps Embed API key.
- **AC5 — Tests:** Unit tests for embed URL builders (`googleLinks.test.ts`) and card state/fallback behavior (`MapLinks.test.tsx`); Playwright test covering open/switch/expand/close and fallback mode.

---

## S7 — Manual Empty-Lots Review & Curation Flow · High · `ui: true`

*Depends on: **S3** (high-contrast Satellite lot visibility) and **S6** (in-app Google Maps / Street View preview card).*

### Acceptance Criteria

- **AC1 — Hidden curation mode (`?review-lots=1`):** Visiting the app with `?review-lots=1` opens a dedicated **Empty-Lots Review** workflow without cluttering the normal end-user UI.
- **AC2 — Side-by-side visual verification:** Stepping to each of the 66 OSM lots automatically flies the map to the lot, switches the base layer to **Satellite** (when `VITE_ESRI_KEY` is set), and displays the lot's Google Maps / Street View preview card (or link-outs when `VITE_GOOGLE_MAPS_KEY` is unset) right beside the review controls so the reviewer can visually inspect whether the lot is actually vacant.
- **AC3 — Fast one-by-one triage with persistence:**
  - Buttons + keyboard shortcuts: **Free (`Y`)**, **Not free (`N`)**, **Skip (`S`)**, plus **Previous / Undo (`Backspace` / `←`)**.
  - Progress bar and counters (`Reviewed X / 66 · Y free · Z not free · W skipped`), plus quick filter (`Unreviewed` / `Free` / `Not free` / `All`) to revisit any lot.
  - All decisions persist immediately in `localStorage` (`bb:lot-review:v1`) so the reviewer can pause and resume across reloads.
- **AC4 — Export & repo apply script:**
  - `"Export verified lots (GeoJSON)"` downloads a valid `VacantLotCollection` containing only lots marked **Free** (plus a `verifiedAt` ISO date metadata field).
  - Repo CLI script `scripts/snapshot/applyVacantReview.ts` (`pnpm lots:apply <path-to-exported.geojson>`) validates the exported GeoJSON against `VacantLotCollectionSchema`, writes it to `public/data/vacant-lots.geojson`, and updates `public/data/manifest.json` (`featureCount`, `bytes`, `sha256`, `reviewedAt`).
- **AC5 — Honest verified-lot label:** When `manifest.json` / `vacant-lots.geojson` carries a manual review date, `LotFinderCard` updates its badge from `"Possibly vacant (OpenStreetMap), not checked on site"` to `"Checked on satellite/Street View (<date>); confirm on site"`.
- **AC6 — Tests:** Unit tests for review state, keyboard shortcuts, export filtering, and `applyVacantReview.ts` manifest checksum update; Playwright test walking through `?review-lots=1` triage and reload persistence.
