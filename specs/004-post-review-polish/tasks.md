# Tasks: Spec 004 Post-Review Polish, UI Redesign & Empty-Lots Curation

## Story PK-100: UI redesign & /impeccable polish (S1 · Urgent)
- [ ] T001 [PK-100] Load `.gemini/skills/impeccable/SKILL.md` (`impeccable context`, `reference/layout.md`, `reference/polish.md`, `reference/typeset.md`, `reference/craft-floor.md`)
- [ ] T002 [PK-100] Deduplicate first-load empty state (only centered welcome card shows Draw / Example / Find lot / Search; left Cuts rail & floating Plot card hidden until plot/draw, with no-WebGL2 fallback)
- [ ] T003 [PK-100] Move Plot controls into collapsible top-left floating card on stage (shared slot with `LotFinderCard`); dedicate left sidebar solely to The Cuts, Result line & Assumptions
- [ ] T004 [PK-100] Redesign top-left Drawing toolbar (`Confirm plot`, `Undo`/`Redo`, `Cancel`) with generous spacing and hierarchy
- [ ] T005 [PK-100] Add explicit `Rail station within 500 m` provenance badge (`Auto-detected`, `Estimate`, `Set by you`)
- [ ] T006 [PK-100] Widen all right drawers to `clamp(500px, 38vw, 720px)`, upgrade Rule/Sources English translation typography to 16 px body text, and size Evidence crops cleanly
- [ ] T007 [PK-100] Deduplicate `SourcesDrawer` links (one `Official copy ↗` page-1 PDF link per document header; keep `Open source document, page N ↗` per clause)
- [ ] T008 [PK-100] Upgrade `CompareTable` typography (`15–16 px`), cell padding, winning-value emphasis, and scroll height
- [ ] T009 [PK-100] Update `DESIGN.md`, unit/E2E tests, 1440 / 375 px screenshots, and `docs/reviews/PK-100.md`

## Story PK-101: Default to "Recommend one" (S2 · High)
- [ ] T010 [PK-101] Set default `buildingType: "recommend"` in `EMPTY_SCENARIO` (`src/state/store.ts`) and `src/data/presets.json`
- [ ] T011 [PK-101] Auto-select highest-floor-area feasible design typology on initial plot evaluation while keeping manual user typology picks sticky on the same plot
- [ ] T012 [PK-101] Update unit & Playwright tests (`store.test.ts`, `presets.test.ts`, `tests/e2e/**`)

## Story PK-102: Map & 3D visibility fixes (S3 · High)
- [ ] T013 [PK-102] Boost vacant-lot fill opacity & contrast over Satellite imagery (`src/map/vacantLayers.ts`)
- [ ] T014 [PK-102] Hide `vacant-lots-*` layers while `draw.mode === "drawing"` and restore on confirm/cancel
- [ ] T015 [PK-102] Set Neighbours `Solid` opacity to `1.0` and `Ghost` opacity to `0.5` (`src/map/siteLayers.ts`)
- [ ] T016 [PK-102] Update `siteLayers.test.ts`, `vacantLayers.test.ts`, and E2E checks

## Story PK-103: Street-level walk upgrades (S4 · High)
- [ ] T017 [PK-103] Increase `WALK.speedMps` to `12` m/s with `Shift` sprint (`24` m/s) in `src/map/walk.ts`
- [ ] T018 [PK-103] Add vertical `pitchDeg` to `WalkPose` and click-and-drag mouse-look (yaw + pitch, using MapLibre `FreeCameraOptions` to look up at tall buildings)
- [ ] T019 [PK-103] Update `WalkPad` HUD hints, `walk.test.ts`, and walk E2E spec

## Story PK-104: Cut-row hover leader line & 3D face highlight (S5 · Urgent · depends on PK-100)
- [ ] T020 [PK-104] Wire hover/focus on the 4 geometric cut rows (`setback`, `height-plane`, `floor-area`, `open-space`) from `CutList` to `Stage`
- [ ] T021 [PK-104] Highlight governed 3D envelope geometry in `src/map/threeLayer.ts`
- [ ] T022 [PK-104] Render live 1 px `--limit` SVG leader line from hovered cut row to projected 3D face centroid in `StageOverlays` (honoring `prefers-reduced-motion`, clean on non-geometric rows)
- [ ] T023 [PK-104] Unit + Playwright E2E verification

## Story PK-105: In-app Google Maps & Street View floating preview card (S6 · High · depends on PK-100)
- [ ] T024 [PK-105] Add Maps Embed API URL builders (`VITE_GOOGLE_MAPS_KEY`) in `src/map/googleLinks.ts` with keyless fallback
- [ ] T025 [PK-105] Build floating closeable/expandable preview card in `src/ui/MapLinks.tsx` with `[Satellite | Street View]` tabs, auto-update on plot change, and `"Open in new tab ↗"` pop-out
- [ ] T026 [PK-105] Update `public/_headers` (`frame-src https://www.google.com`), `.env.example`, ADR-001, and add Human Action Card `docs/guides/google-maps-embed-key.md`
- [ ] T027 [PK-105] Unit & Playwright E2E tests (both embedded and keyless fallback)

## Story PK-106: Manual Empty-Lots Review & Curation Flow (S7 · High · depends on PK-102, PK-105)
- [ ] T028 [PK-106] Build `?review-lots=1` curation UI (`src/ui/LotReview.tsx`) pairing Satellite view + Google Maps/Street View card with Free (`Y`), Not free (`N`), Skip (`S`), Undo, filters, and `localStorage` persistence
- [ ] T029 [PK-106] Add `"Export verified lots (GeoJSON)"` download + `scripts/snapshot/applyVacantReview.ts` (`pnpm lots:apply`) to write curated `public/data/vacant-lots.geojson` and update `public/data/manifest.json`
- [ ] T030 [PK-106] Update `LotFinderCard` badge to show `"Checked on satellite/Street View (<date>); confirm on site"` once curated
- [ ] T031 [PK-106] Unit tests + Playwright E2E verification
