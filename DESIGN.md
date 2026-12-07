# DESIGN.md: Buildable Bangkok — General Machines assignment · "Carved Air"

> Normative design spec (web-craft-studio Rung 1). Stage 4a, PK-33, 2026-12-05.
> Every token, component and state below is binding for `src/styles/tokens.css` and `src/ui/**`.
> **Product title (user decision 2026-12-05):** "Buildable Bangkok — General Machines assignment". The wordmark shows "Buildable Bangkok", with "General Machines assignment" as a secondary label in `--ink-3`; the `<title>` and share card use the full title.

## 1. Identity, scope and ambition

| Item | Decision |
|---|---|
| Surface class | **Functional Product UI** with one native 3D centerpiece. No preloaders, no scroll-hijack, no custom cursor, no decorative shaders. |
| Dominant constraint | A developer must read **what the law allows and why** in under 2 seconds, and trust every number. |
| Ambition tier | **Tier M+**: 85 % calm, predictable tool; 15 % one unmistakable idea (the carve). |
| Originality mode | Craft and Structure Study. SB Concept Study and 6 competitors (`docs/research/references/`) are benchmarks. No copied layouts, copy or assets. |
| Theme | Light only (user decision, 2026-12-05). `forced-colors` supported. |
| Target viewports | Designed for 1440×900 and 1280×800. It must not break at 1024 or 390 (phones are not a target, per spec). |

**Commander's intent:** *The law is a sculptor; the plot is a block of air. Show each rule as the cut it makes, so the developer sees the shape of the law before any design.*

**The premise in one sentence:** a 3D block over the plot, carved by named rules listed beside it; hovering a rule lights its cut; three designs sit inside what is left.

### Defaults this design destroys (and why)

| Category default | What we do instead |
|---|---|
| A rules table beside the map, with nothing tying a row to the geometry | The **Cut List**: each rule row is linked to the face or volume it removes (hover glow + leader line). |
| A row of 4 KPI cards | One **Result line** under the cuts: "64,000 m² of floor · up to 72 m at the street, 208 m at the back". |
| Map left / panel right, 50:50 | Full-bleed 3D **stage**; a slim left **rail** for the input and cuts; a bottom **dock** for the designs; a right **drawer** only on demand. |
| Warm greige and pill buttons (SB) and the cream/vellum editorial style | Cool Bangkok concrete and monsoon haze. Square-shouldered 4 px radii. |
| Red and green as decoration | **Red means only "the law's line"**: plot boundary, envelope edges, cut faces, Fail. Crossing it in a design is a Fail. |

## 2. Signature centerpiece: "The Carve"

- **The question it answers:** *How does this plot get its shape?* The visitor sees a full-height block of air over the drawn plot. The setback slices in from every edge, the height plane shears the top off from the road side, and the floor-area cap settles as a dashed level. Then the three designs rise inside what remains.
- **Mechanism:** the Three.js custom layer on MapLibre (stack already chosen in ADR-001/005). The envelope is built from planes (ADR-005), so **every envelope face already carries the rule id that produced it**. Hovering a cut row highlights the faces with that id and draws a 1 px SVG leader from the row to the face centroid, projected to screen each frame.
- **When it plays:** once, when a plot is first confirmed or the example loads (≤ 900 ms total, any input skips it). For every later input change the geometry updates **instantly** (SC-005), and the changed cut flashes for 160 ms.
- **Cut-away ghost:** the air a rule removes is drawn as red 45° hatching at 14 % opacity. It is shown for the hovered rule, and for all rules while the "Show what the law removes" toggle is **ON (the default, user decision 2026-12-05)**; switching it off keeps only the hovered rule's ghost. The toggle state is part of the shared link.
- **Prelude, "String line" (PK-54, user decision 2026-12-06):** before the carve, the red plot outline runs corner to corner like a surveyor's string (≈ 260 ms), then snaps taut about the plot's centre with one small overshoot (≈ 180 ms, `--ease-snap`). It shares the carve's trigger, its skip rule and its reduced-motion rule. The empty-state card shows the same string running round four pegs, in miniature.
- **Rejected substitutes:** a static axonometric image, a decorative grid or glow behind the map, a separate "3D tab".
- **Guardrails:** device pixel ratio capped at 2, rendering paused when the tab is hidden, `prefers-reduced-motion` gives the final state with no carve, and no WebGL2 gives a stage message while the rail and dock keep working.

## 3. Colour tokens (light)

Neutrals take up about 85 % of the screen, the use colours (only in 3D and the legend) about 12 %, and red (lines and Fail only) about 3 %.

| Token | Gloss | Hex · OKLCH | Role |
|---|---|---|---|
| `--bg-stage` | Monsoon haze | `#E6EAE8` · oklch(0.933 0.005 165) | 3D sky/fog colour, stage background |
| `--surface` | Cast slab | `#F7F8F6` · oklch(0.978 0.003 128) | Rail, dock, drawer |
| `--surface-raised` | Fresh render | `#FFFFFF` · oklch(1 0 90) | Inputs, cards, chips **over the stage** |
| `--line` | Formwork seam | `#D3D8D6` · oklch(0.878 0.006 170) | Decorative hairlines, row dividers |
| `--line-strong` | Shutter edge | `#858D92` · oklch(0.638 0.012 235) | Input and control borders (3.17:1 on surface) |
| `--ink` | Soot | `#14181B` · oklch(0.206 0.009 240) | Primary text, primary button fill, focus ring |
| `--ink-2` | Graphite | `#475057` · oklch(0.426 0.016 241) | Secondary text |
| `--ink-3` | Pencil | `#5F686F` · oklch(0.512 0.016 241) | Captions, units, source notes |
| `--limit` | Zoning red | `#C0182A` · oklch(0.518 0.198 24) | Plot outline, envelope edges, cut hatch, **Fail** |
| `--limit-tint` | Red wash | `#FBE7E8` · oklch(0.944 0.022 14) | Fail chip fill (text `#A3121F`) |
| `--pass` | Paddy green | `#1D6B3E` · oklch(0.469 0.104 154) | Pass |
| `--pass-tint` | Rice-leaf wash | `#E3F1E8` · oklch(0.945 0.019 158) | Pass chip fill |
| `--settle` | Monsoon ochre | `#8A5300` · oklch(0.494 0.109 67) | To settle (text on tint: `#7A4900`) |
| `--settle-tint` | Ochre wash | `#FBEFD9` · oklch(0.956 0.032 83) | To settle chip fill |
| `--later` | Drawing slate | `#46566F` · oklch(0.450 0.046 259) | Checked later, on drawings |
| `--later-tint` | Slate wash | `#E8ECF2` · oklch(0.942 0.009 258) | Later chip fill |

**3D scene and use colours** (fills in 3D and legend swatches only, never text):

| Token | Hex · OKLCH | Use |
|---|---|---|
| `--city` / `--city-top` | `#D5DAD8` / `#ECEFED` | Neighbour extrusions (walls / roofs), fogged into `--bg-stage` |
| `--road` | `#F3F4F2` | Road surfaces; road names in `--ink-2` |
| `--use-retail` | `#E2B65C` · oklch(0.798 0.120 83) | Retail podium |
| `--use-parking` | `#A9AFB2` · oklch(0.750 0.008 229) | Parking floors (+ 2 px stall stripes) |
| `--use-hotel` | `#C9977A` · oklch(0.717 0.073 51) | Hotel |
| `--use-residential` | `#9DBF9F` · oklch(0.771 0.058 147) | Condominium |
| `--use-office` | `#8FADCB` · oklch(0.736 0.055 249) | Office |
| envelope | `#FFFFFF` at 30 % + `--limit` 1.5 px edges | The allowed volume |

**Measured contrast** (script: WCAG 2.x relative luminance, 2026-12-05):

| Pair | Ratio | Pass |
|---|---|---|
| ink on surface / raised / haze | 16.76 / 17.85 / 14.71 | AA, AAA |
| ink-2 on surface / haze | 7.72 / 6.78 | AA, AAA |
| ink-3 on surface / raised / haze | 5.33 / 5.68 / 4.68 | AA |
| limit on surface / haze | 5.79 / 5.08 | AA |
| pass · settle · later on surface | 6.11 · 5.94 · 6.99 | AA |
| verdict text on its tint (pass/fail/settle/later) | 5.59 / 6.64 / 6.64 / 6.28 | AA |
| white on ink button / on limit | 17.85 / 6.17 | AA |
| line-strong (UI border) on surface / raised | 3.17 / 3.37 | ≥ 3:1 ✓ |
| line-strong on **haze** | **2.78** | ✗ → **rule:** controls over the stage always sit on `--surface-raised` chips |

**Status is never shown by colour alone.** Every verdict has a glyph and a word:

| Verdict | Glyph | Word | Colour |
|---|---|---|---|
| Pass | ✓ in a filled square | Pass | `--pass` |
| Fail | ✕ in a filled square + the numeric gap | Fail | `--limit` |
| To settle | ◐ half-filled circle | To settle | `--settle` |
| Checked later, on drawings | ○ dashed circle | On drawings | `--later` |

`forced-colors`: borders stay; glyphs carry the meaning; the 3D canvas gets a `CanvasText` outline frame.

## 4. Typography

One superfamily, chosen because Thai legal text must sit next to English without switching fonts mid-sentence: **IBM Plex** (OFL licence). Thai uses the **looped** cut, **IBM Plex Sans Thai Looped** (user decision 2026-12-06). In the loopless cut, พ reads as a Latin "w" at UI sizes ("w.5"). Looped letterforms are also the style of official Thai documents. Every Thai character, in zone codes, clause chips ("ข้อ") and quotes, falls back to Thai Looped: `--font-sans: "IBM Plex Sans", "IBM Plex Sans Thai Looped", system-ui, sans-serif`.

| Role | Family | Size / line-height (`clamp` where fluid) | Weight |
|---|---|---|---|
| Result figure (e.g. "64,000 m²") | IBM Plex Sans Condensed | `clamp(2.25rem, 1.6rem + 1.6vw, 3rem)` / 1.05 | 600 |
| H1 (view title; one per page, visually small in the rail) | IBM Plex Sans | 1.5rem / 1.2 | 600 |
| H2 (section, e.g. "The cuts") | IBM Plex Sans | 1.125rem / 1.3 | 600 |
| Body | IBM Plex Sans | 1rem / 1.5 | 400 |
| Rule row name | IBM Plex Sans | 0.9375rem / 1.35 | 500 |
| Values and dimensions | IBM Plex Sans Condensed, `tabular-nums` | 1rem / 1.2 | 500 |
| Caption, source note | IBM Plex Sans | 0.8125rem / 1.4 (≥ 13 px, ink-3) | 400 |
| 3D labels (leader callouts) | IBM Plex Sans Condensed | 0.8125rem | 600 |
| Thai legal quote | IBM Plex Sans Thai Looped | 1rem / 1.7 | 400 |
| Clause chip ("MR 33 ข้อ 4") | IBM Plex Sans Condensed + Plex Sans Thai Looped fallback | 0.8125rem | 500 |

Rules: body ≥ 16 px, inputs ≥ 16 px, a 45–70ch measure in drawers, and no italic or recoloured headline words. Uppercase only for zone codes and abbreviations (FAR, OSR, MR 33). The cut-list number column is right-aligned.

## 5. Space, shape, elevation

- **Spacing (4 px base):** `--s-1` 4 · `--s-2` 8 · `--s-3` 12 · `--s-4` 16 · `--s-5` 24 · `--s-6` 32 · `--s-7` 48 · `--s-8` 64.
- **Radii:** `--r-1` 2 px (chips, inputs), `--r-2` 4 px (cards, buttons, drawer). No pills. Survey-peg handles are the only circles.
- **Elevation:** surfaces are separated by a 1 px `--line`, plus one shadow for things floating over the stage: `--shadow-float: 0 1px 2px rgb(20 24 27 / .08), 0 6px 16px rgb(20 24 27 / .10)`.
- **Hit targets:** ≥ 44×44 px for every control (the −/+ stepper buttons are 44 px squares).

## 6. Layout

*(PK-100, 2026-12-07: the Plot card left the rail. It floats at the stage's top-left and folds to
a one-line pill; the rail is The Cuts, the Result line and the assumptions, all in view at
1440×900 and 1280×800 without scrolling. A first load shows only the stage's "No plot yet" card.)*

```
1440×900
┌───────────────────────────────────────────────────────────────────────────────────┐
│ Buildable Bangkok · GM assignment            [Sources] [Copy link] [Mute] [Start over] │ 56 px top bar
├──────────────────────┬────────────────────────────────────────────────────────────┤
│ RAIL 380 px          │ STAGE (MapLibre + Three, full bleed)          [Plan|3D] [⌖] │
│ The cuts (h1)        │ ┌ Plot (floating, 23rem) ┐                                 │
│ ✂ Setback 6 m      ● │ │ first steps · search    │  208 m at the back ─┐           │
│ ✂ Height plane     ● │ │ draw · area · zone      │     ░░░░░╲          │           │
│ ✂ Floor-area cap   ● │ │ road −30+ · station     │ 72 m ▓▓▓▓▓╲◀────────┼── leader  │
│ ✂ Open space       ● │ │ building type        ⌃  │      ▓▓▓▓▓▓│                  │
│                      │ └─────────────────────────┘  folded: [6,400 m² · พ.5 · 30 m road  Edit ⌄]
│ ✂ Permeable green  ● │ ──────────┴───────── Ratchadamri Road ────                  │
│                      │ ┌ DOCK ─────────────────────────────────────────────────┐ │
│ ✂ Height plane     ● │ │ [A Slab ✓ 22·1·4] [B Podium+tower ✓] [C Terraces ✕2]  │ │
│ ✂ Floor-area cap   ● │ │                                         [Compare ⇕]   │ │
│ ⊘ Use-in-zone tests  │ └───────────────────────────────────────────────────────┘ │
│ = 64,000 m² …        │ Concept feasibility only, not legal advice…                 │
│ Assumptions (9) ▸    │ Neighbour heights: 10,739 from map data, 1,650 estimated…  │
└──────────────────────┴────────────────────────────────────────────────────────────┘
                     right DRAWER clamp(500px, 38vw, 720px) slides over stage
```

| Breakpoint | Behaviour |
|---|---|
| First load (any width, 3D working) | No rail, no Plot panel: the stage takes the full width and the centred "No plot yet" card holds the only actions (Draw a plot, Try the Ratchadamri example, Find an empty lot, Search a place). The rail and the panel appear when a plot exists or drawing starts. On phones the blank stage is 74svh. |
| ≥ 1280 | As drawn. The Plot panel floats top-left over the stage (max height: the stage minus the dock); the status column (site chip, design note) starts under it. The drawer overlays the stage (the stage does not reflow, so the camera is kept). |
| 1024–1279 | Rail 340 px; dock cards shrink to name + verdict; the drawer is 500 px. |
| 768–1023 | The rail becomes a collapsible left sheet (one "The cuts" button); the Plot panel floats on the full-width stage; the dock stays. |
| < 768 (390×844) | Single column: top bar with 2 items (title, menu); stage 52svh; then rail, which here starts with the Plot card (no floating panel on a 52svh strip); the dock becomes a vertical list. A note says "Best on a laptop: drawing a plot needs a mouse". No horizontal overflow. |
| No WebGL2 / map failed | The stage shows its message; the Plot card goes back to the top of the rail (heading "Your plot"), so every action stays reachable. |

## 7. Components (inventory → Vault audit)

| Widget | Vault category | Audited reference (technique only) | Licence · use | Our pattern |
|---|---|---|---|---|
| 3D stage + envelope | 3d-webgl | `codrops-hub:plateforme-10` (5) · `animorio:tables-on-the-plan` (4) | reference_only / commercial_ok · clean-room | Low-poly city in haze, camera eases (≤ 400 ms) between Plan and 3D |
| Carve sequence | loader-preloader | `animorio:loading-screen-where-the-drawing-traces-itself-and-opens` (5) | commercial_ok · technique only | The cut lines trace first, then the volumes cut; not a loader (it never blocks input) |
| Plot drawing + survey-peg handles | form-input / micro-interaction | `codrops-hub:simple-interactive-points-effect` (3) | reference_only · clean-room | In-house MapLibre drawing (`src/map/draw.ts`, ADR-002 amendment); corner handles drawn as Thai survey pegs (หมุดหลักเขต): 12 px white square with a red top |
| Cut List rows | accordion-tabs | `animorio:file-tree-on-a-leash` (4) | commercial_ok · technique only | Rows tethered to the 3D face by a leader line |
| Design dock → compare table | card | `animorio:map-to-list-transition-where-the-pins-become-the-prices` (5) | commercial_ok · technique only | Dock cards expand into equal columns (FLIP, ≤ 240 ms) |
| Rule drawer, checklist drawer | modal-drawer | `animorio:drafted-share-dialog` (4) | commercial_ok · technique only | Right drawer with a `<h2>` title, Esc and return focus |
| Empty state | 404-empty | (none fit; authored) | n/a | "Draw your plot" over a top-down map with ghost cut rows |

Vault previews could not be fetched (no remote credentials on this machine). The audit used catalogue metadata only, and no Vault code is copied.

### 7.8 Catalog picks (PK-54 UI craft pass, user picked every ★ on 2026-12-06)

The full table with preview links and alternatives is in `docs/research/ux/CATALOG_PICKS.md`. All are clean-room CSS Modules or WAAPI: no new dependency, no Tailwind. Shared primitives are in `src/ui/craft/`.

| # | Element | Pattern | Where |
|---|---|---|---|
| 1 | Wordmark | Set-square mark: the line draws, the square snaps up, the red peg lands | `SetSquareMark` |
| 2 | Headings | Blur-in per word, 45 ms stagger (real text kept for screen readers) | `BlurIn` |
| 3 | Plot card buttons | Press scale 0.97, hover tint | `Rail.module.css` |
| 4 | Place search | One "beam" sweep along the field on focus | `.beam` |
| 5 | Draw a plot | Tape-measure ribbon on hover / focus | `.tape` |
| 6 | Clear plot | Hold to confirm (650 ms, red fill); a keyboard press confirms at once | `HoldButton` |
| 7 | Selects, road width | Drum roll on change (180 ms) | `rollIn` |
| 8–10 | Building type, size radios | Chips; the chosen one fills with ink | `.sizePicker` |
| 11 | Road width | Drafting-ruler slider: metre ticks, red hairline thumb | `.ruler` |
| 12 | Design cards | The massing glyph stands up as the cards arrive (70 ms stagger), lifts when chosen | `DesignDock.module.css` |
| 13 | Result figure | Rolling digits | `NumberFlow` |
| 14 | Show what the law removes | Switch thumb with a small snap and a stretch on press | `.switch` |
| 15 | Drawers | Slide in on the drawer curve; a red thread traces the edge once | `ThreadEdge` |
| 16 | Assumptions | Height-animated accordion (open only; closing is instant) | `.assumptions` |
| 17 | Verdict | Radial ring, one arc per verdict, beside the glyph counts | `VerdictBar` |
| 18 | Compare table | Paired bars under floor area and height | `CompareTable` |
| 19 | Empty state | Pegs drop in; the red string runs round them | `EmptyStage` |
| 20 | Loading | Ring spinner in the "Loading surrounding city…" chip | `Ring` |
| 21 | Plan / 3D | Segmented control with a sliding ink pill | `Segmented` |
| — | Recentre | Tooltip: 450 ms delay, instant once one has just closed | `Tooltip` |
| — | Stage labels | Label-maker print when a label's text changes | `printLabel` |
| — | North arrow | Compass ring, ticks and a red half needle | `StageOverlays` |

Specified now, built by later stories: #22 toast (Sonner-style, 400 ms `ease`, bottom-left of the stage; PK-58 "restored", PK-60 undo), #23 narration captions (PK-68; blur-in per phrase, bottom-centre), #24 build step tracker (PK-69; the four stages draw / rules / carve / designs, current step in ink).

### 7.1 Top bar
Wordmark; a **scenario chip** (road name · area · zone · road width), with the zone always spelled out, e.g. "Ratchadamri Rd · 6,400 m² · Zone พ.5 (commercial) · road 30 m". Clicking it scrolls the rail to Plot. On the right: `Copy link` (secondary button) and `?`, which opens the assumptions and method drawer.

### 7.2 Plot card (floating Plot panel; the rail without 3D or on phones)
- **Panel (PK-100):** a raised card (one `--shadow-float`, no border), 23rem wide, its title row sticky with a 44 px collapse chevron. Folded, it is one square-shouldered bar on `--surface-raised`: `6,400 m² · พ.5 · 30 m road` (600, tabular) then `Edit ⌄` (caption, ink-2); a missing width reads "road width needed", and rules that are not the plot's own zone read `พ.5 what-if`. It folds only when the user presses the chevron (never by itself). It shares the top-left slot with the Empty lots card: while that card is open the panel is not shown. "First steps" sits at the top of the expanded card as a flat `--surface` block (never a card in a card).
- **Drawing toolbar (PK-100 AC3):** while drawing the card is only "Draw your plot": the how-to (caption), the corner count as the line to watch (row size, 600, tabular), the parallelogram hint, then one row under a hairline: the joined `Undo|Redo` pair on the left, a quiet underlined `Cancel` and the primary `Confirm plot` on the right.
- `Draw a plot` / `Edit corners` button; with no plot, also "Try the Ratchadamri example" (PK-57: the Preset select and the narrow-road and L-shaped presets are gone); place search (shows "Search unavailable, try the example or pan the map" when it fails).
- Area: `6,400 m²` with `4 rai 0 ngan 0 wah` under it in ink-3.
- Zone: `พ.5 Commercial` chip, then `detected from the BMA plan map · Change`.
- Road: road name, then the stepper `[−] 30 m [+]` (44 px squares, whole metres), then the source note in ink-3 ("Right-of-way from BMA road data; lower value used. Correct it if you know the registered width."). "Edge 2 faces the road · Pick another edge" puts the stage into edge-pick mode.
- Station within 500 m: Yes/No radio (native semantics), then its provenance in caption type (PK-100 AC4): "Auto-detected from BMA 500 m station map (BTS Chit Lom)" in ink-3, "Estimate (station map unavailable — verify on map)" in `--settle-text-on-tint`, or "Set by you" in ink-2 (500).
- Building type: radio list of 6 (Office over retail, Residential condominium, Hotel with retail below, Retail and leisure, Mixed use, Recommend one). With Recommend chosen, one line: "Hotel with retail below allows the most floor area here: …" (no money).
- After confirmation the card can fold to the one-line summary pill with `Edit` (PK-100).

### 7.3 Rail: The Cuts (signature list)
Two row types, in this fixed order (the order the carve plays):

1. **Cut rows** ✂: Setback · Height plane · Floor-area cap (FAR or road cap, whichever governs) · Open space (OSR + land open space + permeable green).
2. **Test rows** ⊘ (go / no-go gates, no geometry): building class, road and frontage tests, use-in-zone tests.
3. **To settle rows** ◐: FAR bonus.

Each row has the glyph, name, value (right, tabular), a one-line effect ("Footprint 6,400 → 3,808 m²"), a clause chip, and a **Governs** tag (red outline) on the binding rule. Hovering or focusing a row lights its faces and draws the leader; clicking opens the Rule drawer. Rows are `<button>`s in a `<ol>` (a real sequence).

**Result line** (sticky at the bottom of the cut list): `64,000 m²` (result figure) + "of floor allowed · up to 72 m at the street, 208 m at the back". Below it: the `Show what the law removes` toggle (default **ON**).

**Assumptions** (always visible, collapsed to a wrapped one-line list): "Plan 2556 in force · strictest rule wins · FAR bonus off · parking counts as floor area · one road only · site assumed cleared · road assumed straight · neighbour openings assumed on all sides · editable defaults: (current values)". Expanding the list shows an "Edit assumptions" button that opens the editor drawer: efficiency, unit/room size, floor heights, podium floors, basement levels 0–4, parking per space, mixed split. Each field shows its range; out-of-range values are rejected in place, with the message shown when the edit ends (blur or Enter), not mid-typing. *(Changed in Story 7 Stage 9, N9: a real button in the expanded list, rather than a `▸` glyph in the collapsed line, is reachable by keyboard and screen reader.)*

### 7.4 Stage overlays (all on `--surface-raised` chips)
Plan|3D segmented control, a recentre button, height callouts on the envelope (leader + label, "72 m at the street-side line" and "208 m at the back"), a road-name label, design labels ("Hotel · 19 floors", "Car park · 2 floors", "Retail · 2 floors"), and a north arrow. Bottom-left footer strip: the disclaimer (always) + the site-data counter.

### 7.5 Design dock
Three equal cards (A Slab, B Podium + tower, C Stepped terraces). Each has an SVG mini-axonometric glyph drawn from the design's real massing, the name, `61,200 m² · FAR 9.56`, `24 floors · 79 m`, and a **verdict bar**: a segmented 4-colour bar with counts (`22 ✓ · 0 ✕ · 1 ◐ · 4 ○`). A failing design shows `✕ 2 fail` first and its reason ("Tower needs 23 m+ but road < 10 m"); it is never hidden. Selecting a card shows that design in 3D; `Checklist` opens the drawer. **Compare ⇕** expands the dock into a full-width table with equal columns (total floor area, FAR used, floors, height, units or rooms, parking required vs provided, parking levels, open space m² and %). *(PK-100 AC7)* Cells are `--text-row` (15 px) with 10 × 14 px padding, figure names in ink-2 as row labels, design names as a sticky 16 px header over a `--line-strong` rule, the Result row in 500, and the most floor area and FAR among designs that fit set in 600 with a small outlined "most" tag (never colour alone). The table scrolls inside `max-height: 55vh`.

### 7.6 Drawers (right, `clamp(500px, 38vw, 720px)`, full width on phones, focus-trapped, Esc closes, focus returns to the opener)
- **All drawers (PK-100 AC5):** Rule, Sources, Checklist, Assumptions and Ask share `--drawer-w`. English translations are body text (1rem / 1.6, ink-2, ≤ 68ch), not captions; gazette crops take the drawer's full width.
- **Sources drawer (PK-100 AC6):** each document heading (h3, `--text-h2`) carries one `Official copy ↗` link on its right, opening the archived PDF at page 1; each clause keeps only `Open source document, page N ↗`.
- **Rule drawer:** "What this means" (plain English) → the value and how it was worked out → the clause reference → the Thai sentence (Plex Sans Thai, quoted) → `Open source document, page N ↗` → (stretch, US5) a gazette crop with the sentence boxed in `--limit`.
- **Checklist drawer:** a verdict summary, then rows grouped Fail → To settle → Pass → On drawings (**fails first**). Each row: parameter · permitted · proposed · verdict · gap ("needs road ≥ 18 m, have 12 m"). Under it, the floor stack table (level, use, area) with a total row that equals the reported total.

### 7.7 Buttons and inputs (state matrix)
| State | Primary (ink fill) | Secondary (raised, line-strong border) | Row / chip |
|---|---|---|---|
| default | `--ink` fill, white text | white, `--line-strong` | transparent |
| hover | `#2A3035` | `--surface` | `--surface-raised` |
| active (pressed) | `#000` + 1 px inset | `--line` fill | `--line` fill |
| selected | n/a | ink border 2 px | 3 px `--ink` left bar + raised |
| disabled | 38 % opacity + `aria-disabled`, not focusable when inert | same | same |
| focus-visible | 2 px `--ink` ring, 2 px offset (on haze: 2 px white halo inside) | same | same |

## 8. The four states, for every view

| View | Default | Loading | Empty | Error |
|---|---|---|---|---|
| **Stage** | City, plot, envelope, selected design | The plot and envelope render on plain haze ground at once; the city fades in (200 ms) when its data arrives; chip "Loading surrounding city…". **No blocking loader.** | Top-down map, no plot (also the first load, PK-57); centred raised card: "Click the corners of your plot, or try the example." + `Draw a plot` + "Try the Ratchadamri example" (loads it in 3D). Below 768 px the card drops its drawing so it stays clear of the map attribution | No WebGL2: "3D isn't available in this browser. Results are still shown." City failed: chip "The surrounding city could not load; plot and results still work." |
| **Plot card** | Filled, collapsed summary | Search: a "Searching…" status line under the field (announced; no spinner glyph, amended Stage 9 PK-42); zone detection: "Reading zone…" line | "No plot yet" + Draw / "Try the Ratchadamri example" | Crossing edges: outline turns to a red dash + "Plot edges cross; drag a corner to fix". < 3 corners: Confirm disabled + "Add at least 3 corners". Zone not loaded: "This zone's rules aren't loaded; showing พ.5 rules as a what-if." Road unknown: the field is empty, required, with a red outline |
| **Cut List** | Rows + Result line | Skeleton rows the same height as real rows (only at boot, before rule data parses) | 5 ghost rows at 40 % opacity + "Draw a plot to see what the law allows" | **Out of date:** the last valid result stays, with a 6 px diagonal ink-3 stripe band and the label "Out of date: fix the plot to update". No buildable area: "Setbacks leave no buildable area" + the empty inset drawn on the stage |
| **Design dock** | 3 cards | Card skeletons (only at boot) | Hidden until a plot exists; then "Designs appear once the plot and road are set" | A typology that can't fit shows as a failing card with its reason. Every design fails: dock headline "No design fits these rules. Each card says why." A selected failing design is drawn faded in 3D, its label ends "· fails" and a stage note gives the reason; the Compare table leads with a Result row. |
| **Rule drawer** | Full detail | Gazette crop: a box at the image's aspect ratio | n/a (only opens from a row) | Source link missing: "Source page not archived yet" in `--settle` (should not occur; test G9) |
| **Checklist drawer** | Grouped rows | n/a (compute is instant) | n/a | The design is out of date: the same stripe band as the Cut List |
| **Shared link** | Loads the scenario | n/a | n/a | Toast: "This link could not be read. Showing the Ratchadamri example instead." |

There is no login, so there is no access-denied state (spec: no accounts).

## 9. Motion

- **Physical law:** *cut, then settle*, like a saw through foam: a decisive start and a soft stop. Easing `--ease-cut: cubic-bezier(.2,.8,.2,1)`.
- **Tokens (PK-54, Emil Kowalski pass), in `src/styles/tokens.css`:** `--ease-out` `cubic-bezier(0.23, 1, 0.32, 1)` for anything entering or responding; `--ease-in-out` `cubic-bezier(0.77, 0, 0.175, 1)` for on-screen movement (the segmented pill, camera moves use the matching cubic in-out); `--ease-drawer` `cubic-bezier(0.32, 0.72, 0, 1)` for drawers; `--ease-snap` `cubic-bezier(0.34, 1.56, 0.64, 1)` for the one small overshoot (string line, switch thumb, glyph stand-up). Durations: `--dur-press` 120 ms, `--dur-ui` 180 ms, `--dur-panel` 260 ms, `--dur-reveal` 420 ms. Never `ease-in` on UI; nothing over 300 ms except drawers, the empty-state reveal and the two signature moments.
- **Frequency rule:** things used tens of times a session (stepper, selects, chips) get a press scale and at most a 180 ms roll; nothing on them loops. The search beam runs once per focus, not while typing.

| Driver | What moves | Duration | What it tells the visitor |
|---|---|---|---|
| State | Row hover glow, leader line draw | 120 ms | "This rule is this face." |
| State | Changed-cut flash after an input | 160 ms | "This rule just changed the answer." |
| State | Drawer slide, dock → compare (FLIP) | 220–240 ms | "Same data, closer look." |
| Signature | String line, then the carve (first plot or the example only) | 440 ms + ≤ 900 ms, any input skips both | "The law shapes the plot, rule by rule." |
| Camera | Plan ↔ 3D, recentre | 400 ms | Orientation only; input never moves the camera (US3-6). |

- `prefers-reduced-motion`: every duration becomes 0; the carve shows its end state; leader lines appear without drawing.
- Performance: DPR ≤ 2; rendering paused when hidden; orbit ≥ 30 fps (SC-006); no animation blocks an update (≤ 100 ms, SC-005).

## 10. 3D scene look
- Fog colour = `--bg-stage`, starting 350 m from the plot, so the city fades into monsoon haze rather than ending at a hard edge.
- Neighbours: `--city` walls, `--city-top` roofs, no outlines. Buildings inside the plot are hidden.
- Zone (PK-61): the พ.5 boundary as a 1.5–2.5 px dashed `--limit` line at 70 % opacity on the ground, above the city and under the plot and envelope. The map opens framed on it; it cannot be zoomed out past or panned off screen; the camera tilts to 85°.
- Zone intro (PK-63): at zoom ≤ 14 the zone is washed in `--limit` at 10 %, everything outside is veiled in `--ink` at 32 %, and a centred label ("พ.5 Commercial" at `--text-result`, "Central Bangkok (Silom · Sathorn · Ratchaprasong)" in `--ink-2`) sits on a 90 % white plate. All three fade linearly to nothing at zoom 15, leaving the outline. The label never takes pointer events, sits under the plot's callouts and controls, and sits in the upper part of the stage until a plot is confirmed (pinned to the top edge below 1024 px).
- Empty lots (PK-64): OSM "possibly vacant" lots show from zoom 14, fading in to a `--settle` fill at 22 % with a dashed `--settle` outline as the zone intro fades out; the chosen lot gets a 3 px `--ink` outline. "Find an empty lot" (Plot card and the "No plot yet" card) opens a raised **Empty lots** card (top-left of the stage; along its bottom below 768 px): "Lot N of M, nearest first", the lot's name or kind, its area and an OpenStreetMap link, the label "Possibly vacant (OpenStreetMap), not checked on site" on the `--settle-tint` wash, then Previous / Next and the primary "Use this lot as my plot". States: Loading "Finding empty lots…", Empty "No possibly vacant lots are mapped…", Error "Empty lots could not load.", and a lot whose outline cannot be a plot disables Use with the reason in `--limit-text-on-tint`.
- Plot: a 2 px `--limit` outline on the ground; survey-peg handles in edit mode; the road edge marked by a 4 px `--ink` dash along that edge with a "Road" tag.
- Envelope: white at 30 % opacity, 1.5 px `--limit` edges; the sky plane gets a faint 2:1 slope tick pattern.
- Designs: use colours, a 1 px darker line at each floor, parking floors striped, basements drawn below ground in an 8 % ink section cut when "Show basements" is on.
- Labels: raised white chips, Plex Sans Condensed 13 px, with 1 px ink leaders.

## 11. Copy voice
Short, declarative, numbers first. Say "floor area", not "GFA", in the UI (GFA appears in the drawer explanation). Name the law in every rule ("MR 33 ข้อ 2"). Avoid "seamless", "powerful", "No X. No Y." and emoji. Sample numbers on mocks (anything other than SB's verified 64,000 m² / 72 m / 208 m / 6 m) are **sample content** until the engine computes them.

## 12. Assets
$0, procedural only: the city, envelope, designs and mini glyphs are generated from data (Stage 2 verdict; no fal.ai or forma). Optional generated assets (an empty-state illustration, a social share card) are deferred to Stage 4b and need user approval first.

## 13. Open items for review
1. ~~Working title~~ **Decided:** "Buildable Bangkok — General Machines assignment".
2. ~~Zone colour~~ **Verified 2026-12-05:** Bangkok Comprehensive Plan B.E. 2556, ข้อ 7(4), says "ที่ดินประเภท พ. ๑ ถึง พ. ๕ ที่กำหนดไว้เป็นสีแดง ให้เป็นที่ดินประเภทพาณิชยกรรม" ("zones พ.1–พ.5, shown in red, are commercial land"), archived gazette PDF p.5 (`docs/research/domain/sources/pdf/bkk-comprehensive-plan-2556-gazette.pdf`). The same clause sets ย.1–4 yellow and ย.5–7 orange. So "Zoning red" is accurate for พ.5. In the UI, red keeps one meaning for every zone, "the law's line", and is not swapped per zone.
3. ~~Removed-air toggle default~~ **Decided:** ON by default (14 % red hatching outside the envelope; never hides the designs).
