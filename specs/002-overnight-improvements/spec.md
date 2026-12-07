# Spec 002: Overnight improvements (UI craft, map, drawing, cinematic, narration, AI)

> Created 2026-12-06 from a `/grill-me` session (all decisions confirmed by the user in chat). Feature Requests after Stage 5, sliced into Stories. Linear project: General Machines Assignment. Backlog order = priority order (`.workflow/backlog.json`).
> Deadline context: assignment due **2026-12-07 19:13 IST**. Autopilot runs overnight until 10:00 IST and **never deploys**.

## Global rules for every story in this spec

- **Design language:** keep the "Carved Air" identity in `DESIGN.md` (colours, IBM Plex, the red `--limit` cut line). Follow the component specs, motion tokens and catalog picks that **S0 (UI craft pass)** writes into `DESIGN.md`. New UI must look like it was part of S0.
- **Styling:** CSS Modules + `src/styles/tokens.css`. No Tailwind. `motion` only if S0 added it.
- **Motion:** every animation respects `prefers-reduced-motion` (skip to end state). Interruptible: any user input skips a camera/cinematic animation.
- **Accessibility:** keyboard reachable, visible `:focus-visible`, ≥ 44 px touch targets, AA contrast, `aria-live` for spoken/caption text.
- **Tests:** unit tests for logic (Vitest), e2e (Playwright) for each user-visible flow. `pnpm typecheck && pnpm lint && pnpm test && pnpm e2e` green before PR.
- **No new keys in code.** Keys come from env (`VITE_ESRI_KEY` public + referrer-locked; `ANTHROPIC_API_KEY` Worker secret only). Feature hidden when its key is missing; never greyed-out or broken.
- **Honesty:** never invent data. Label "possibly vacant (OpenStreetMap), not checked on site"; label machine translations.
- No OpenDesign mock-ups for these stories (decision 2026-12-06): each UI story updates `DESIGN.md` §7/§9 itself.

---

## S0 — UI craft pass (catalog picks + be-creative + Emil motion + impeccable) · Urgent · interactive (user present)

Run **now, with the user**, before autopilot claims UI stories. One branch, one PR, three commits.
1. **Catalog:** use `web-craft-studio` (`/Users/prayushkale/projects/web-resources-dl/skills/web-craft-studio`, `vault.py`) to find 2–3 candidates for every UI element (wordmark/title, headings, search field, select, buttons, segmented controls, radios, switch, steppers, number input, design cards, callout chips, drawers, details/accordion, verdict bar, compare table, empty state, loading/error, map controls, cursor, plus new: captions, toast, step tracker). Write `docs/research/ux/CATALOG_PICKS.md` (name, collection, preview URL, licence `commercial_ok`/`attribution_required` only, why). User picks in chat. Add a `be-creative` "signature moment" proposal. Implement the picks (port to CSS Modules).
2. **Motion:** Emil Kowalski skills (`improve-animations` / `review-animations` / `animate`) across the app.
3. **impeccable:** audit + fixes.
- **AC:** picks implemented; `DESIGN.md` updated (component specs, motion tokens incl. `--ease-cut`, catalog picks); before/after screenshots 1440 + 375 in `docs/screenshots/<TICKET>/`; Review Checkpoint approved by user; all tests green; no behaviour change.
- **Fallback:** if time runs out, merge steps 1–2 and move step 3 to the top of the autopilot queue.

## S1 — Bug: office-over-retail podium bigger than the office · Urgent

Observed: Office over retail, 11 m road, Podium + tower: retail 9,248 m² vs office 2,256 m².
- **AC1:** root cause found in `src/domain/design/solve.ts` / `stack.ts` / `podiumTower.ts`, written up in the PR; failing test first.
- **AC2:** for `office-retail`, office GFA ≥ retail GFA: the retail podium drops floors (min 1) until office ≥ retail.
- **AC3:** if still impossible (height plane caps the tower), the design card shows a plain note e.g. "Mostly retail on an 11 m road: the height limit caps the tower" instead of hiding it.
- **AC4:** property test over road widths 6–40 m holds AC2/AC3; existing benchmark numbers unchanged where the rule already held.

## S2 — Bug: hotel on a 12 m road gives 42 rooms · Urgent

Pre-existing on main (noted in `.workflow/state.json`, Stage 9 PK-43). Reproduce, root-cause, failing test first, fix, explain the expected number with the rule that drives it. If 42 rooms is actually correct, document why in the card/checklist and close as not-a-bug with evidence.

## S3 — Start empty; one example button; remove two presets · Urgent

- **AC1:** first load (no saved session) shows **no plot**: map framed on the พ.5 zone in Plan view (S7 adds the zone framing; until then frame current default extent).
- **AC2:** empty card offers **"Try the Ratchadamri example"** (one button) + "Draw a plot".
- **AC3:** `narrow-soi` and `l-shaped` removed from `presets.json`, `PRESETS`, the Preset `<select>` (remove the select if only one preset remains; the example button replaces it), unit tests, snapshot script `presetExtent()` (keep extent covering Ratchadamri + zone).
- **AC4:** all e2e specs that relied on the default benchmark click the example first; all green.

## S4 — Session persistence · Urgent

- **AC1:** autosave to `localStorage` (debounced, versioned key `bb:session:v1`): plot (corners, road edge, road width), all settings, selected design, assumptions, Plan/3D, neighbours mode, camera.
- **AC2:** refresh restores exactly; corrupted/old-version data is ignored safely (valibot-validated) and falls back to empty start.
- **AC3:** **"Start over"** button clears the session (confirm inline, no `window.confirm`).
- **AC4:** no share link in this story (ADR-004 URL state stays future work).

## S5 — Drawing: circle corners + three points make a parallelogram · Urgent

- **AC1:** corner markers are filled 12 px circles (ink) with a 2 px white ring; first corner larger + gentle pulse while drawing (click to close); grow on hover/drag; 24 px+ hit area kept.
- **AC2:** with exactly 3 corners A,B,C a faded dashed preview of D = A + C − B is shown; **Confirm** makes it a 4-corner plot; placing a 4th point replaces the preview. Computed in metres (local projection), not raw lng/lat.
- **AC3:** unit tests for the parallelogram maths (incl. near-collinear points → validation issue, not a crash); e2e: 3 clicks + Confirm → 4 corners, area matches.

## S6 — Drawing: undo / redo for plot shape · Urgent

- **AC1:** history covers add corner, drag corner, parallelogram completion, confirm, clear. Max 50 steps.
- **AC2:** Undo / Redo buttons in the plot card + ⌘Z / Ctrl+Z and ⇧⌘Z / Ctrl+Y (not while typing in an input).
- **AC3:** settings (road width, type, …) are **not** in this history.
- **AC4:** unit tests on the history reducer; e2e undo/redo round-trip.

## S7 — Zone outline, zoom/pan limits, framed on load, tilt to 85° · Urgent

- **AC1:** the 7 พ.5 polygons from `zones-2556.geojson` drawn as an outline layer (above basemap, below envelope).
- **AC2:** `minZoom` so the whole zone fits the viewport; `maxBounds` = zone bbox (≈100.5126–100.5651 E, 13.7163–13.7575 N) + ~20 % margin. Zone can never leave the screen.
- **AC3:** empty first load frames the zone (fitBounds) in Plan.
- **AC4:** `maxPitch` 85 (MapLibre allows up to 180); camera near road level works without clipping issues in the Three layer (check near plane).
- **AC5:** e2e: zoom-out stops at minZoom; panning clamps.

## S8 — Flat Plan view + Neighbours Solid / Ghost / Off · Urgent

- **AC1:** Plan = pitch 0 **and** neighbour extrusions hidden; neighbours shown as flat light-grey footprints; our massing still shown.
- **AC2:** in 3D a segmented control **Neighbours: Solid / Ghost / Off** (Ghost ≈ 15 % opacity + outline).
- **AC3:** persisted via S4 if merged; e2e covers both.

## S9 — Zone intro: tint, dim outside, centred label · High

- **AC1:** zoom ≤ ~14: พ.5 filled with a soft tint, everything outside dimmed, large centred label "พ.5 Commercial · Central Bangkok (Silom · Sathorn · Ratchaprasong)".
- **AC2:** zooming in fades the fill and label smoothly; only the outline (S7) and empty-lot highlights (S10) remain.
- **AC3:** label is real DOM/symbol text, readable (AA) on the basemap.

## S10 — Find empty lots · High

- **AC1:** snapshot script fetches OSM "possibly vacant" features (`landuse=brownfield|greenfield|construction`, `building=construction`, similar per `MAP_VIEWS_RESEARCH.md` §5) clipped to พ.5 → `public/data/vacant-lots.geojson` + manifest entry (source, date, count).
- **AC2:** highlighted on the map when zoomed in; clicking one flies to it and offers **"Use this lot as my plot"** (polygon → plot corners; road edge auto-picked as the edge nearest the widest adjacent road; editable).
- **AC3:** **"Find an empty lot"** button with Previous / Next, nearest-first from the map centre.
- **AC4:** label everywhere: "Possibly vacant (OpenStreetMap), not checked on site".
- **AC5:** if very few lots exist in พ.5, ship what exists and log a `limitation` row; never invent lots.

## S11 — Satellite (Esri) + Google Maps / Street View links · High

- **AC1:** Map / Satellite toggle using Esri World Imagery raster with `VITE_ESRI_KEY` (referrer-locked); attribution shown; hidden if the key is missing.
- **AC2:** "Open in Google Maps ↗" (satellite/3D) and "Street View ↗" (Maps URLs, `map_action=pano`, heading toward the road edge) link-outs. No Google SDK, no Google content inside our map (ToS).
- **AC3:** `public/_headers` CSP allows the Esri tile host; ADR-001 amendment in `docs/adr/` ("one public referrer-locked key + one server-side AI secret").
- **Human:** needs the Esri key (Human Action Card `docs/guides/esri-api-key.md`). Build with the flag off if absent.

## S12 — Street-level walk mode · High

- **AC1:** "Street level" button puts the camera at 1.6 m eye height on the road edge looking at the plot (`calculateCameraOptionsFromTo`, `centerClampedToGround: false`).
- **AC2:** WASD / arrows walk & turn; Esc or a button exits back to the previous view; on-screen buttons for touch.
- **AC3:** respects zone bounds; reduced motion → no easing.

## S13 — Cinematic build · High

- **AC1:** plays when a plot is confirmed (drawn, empty lot, example) and from a **"Replay build"** button; **not** on live what-if tweaks.
- **AC2:** sequence: camera eases to 3D with a slow ~15° orbit → existing carve → floors stack one by one (whole build ≤ ~3 s) → totals count up.
- **AC3:** any click/drag/key skips to the end; reduced motion skips entirely.
- **AC4:** emits a "build ready" event other features (S14) can listen to.

## S14 — Narration with captions · High

- **AC1:** browser Web Speech API (best available English voice), synced on-screen captions (`aria-live="polite"`).
- **AC2:** speaks: plot chosen (area, zone, road); input prompts ("Pick the road edge", "Set the road width"); building ready (type, floors, total m², share of allowed floor area used, the rule that limits it most).
- **AC3:** on by default, starts after the first user gesture; clear mute button, mute persisted. *(Default changed to muted by spec 003, 2026-12-07.)*
- **AC4:** fixed templates (no AI); e2e runs muted / stubs `speechSynthesis`.

## S15 — Game feel: missions + juice · Medium

- **AC1:** first-use step tracker ("missions"): find a lot → draw it → choose a type → watch it build; dismissible; progress persisted.
- **AC2:** juice: rolling numbers, small sound effects (corner click, floor-landing thunk) sharing narration's mute, short celebration when every rule passes.
- **AC3:** no badges / score / challenge mode.

## S16 — AI Worker + "Ask about this plot" · Low

- **AC1:** Cloudflare Worker route `/api/ai` (wrangler `main` + assets), Claude via `ANTHROPIC_API_KEY` secret (never in browser), model `claude-sonnet-5-5`; Cloudflare rate limit 10 req/min per visitor; `max_tokens` capped; only the current scenario facts + cited clauses sent.
- **AC2:** "Ask ✦" button in the design dock opens a right drawer (same pattern as Rule/Checklist drawers); answers quote current numbers and cite clauses (link to S18 Sources when present).
- **AC3:** hidden when the Worker reports no key. ADR amendment. Local dev via `.dev.vars` (git-ignored).
- **Human:** Anthropic key + monthly spend cap (Human Action Card `docs/guides/anthropic-api-key.md`). Build with feature off if absent.

## S17 — AI "Describe it in words" · Low

- **AC1:** one text field at the top of the plot card ("hotel on a 12 m soi near BTS…") → `/api/ai/parse` (model `claude-haiku-5-5`, structured output validated with valibot) → fills settings; changed fields flash; single **Reset**.
- **AC2:** hidden without key; never changes the plot geometry.

## S18 — Sources panel: Thai clauses + English translation · Low

- **AC1:** the ~30–40 clauses the app cites (Comprehensive Plan 2556, MR 33, MR 55, BMA 2544) stored as static JSON: verbatim Thai, English translation (written by the build session, no runtime key), source link, clause id.
- **AC2:** "Sources" drawer; clicking a rule in "The cuts" / Rule drawer opens its clause.
- **AC3:** each translation labelled "Machine translation, checked against DOMAIN_PRIMER.md".

## S19 — impeccable check of the new UI · Low (last)

Run `impeccable` audit + fixes over everything built after S0 (zone UI, toggles, captions, missions, AI drawer, Sources). Keep S0's DESIGN.md decisions. Screenshots + Review Checkpoint.
