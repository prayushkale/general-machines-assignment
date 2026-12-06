# Feature Specification: Bangkok Plot Feasibility Tool

**Feature Branch**: n/a during docs stages (ticket branches are created from Stage 6)

**Created**: 2026-12-05

**Status**: Draft (Stage 1b output)

**Input**: General Machines generalist brief (`docs/research/domain/sources/01-assignment-brief.md`):
"Given a plot and a building type, it shows what's allowed and the concept designs that fit, in
3D." Synthesised with `docs/research/domain/DOMAIN_PRIMER.md`, `docs/research/domain/SOURCES.md`,
`docs/research/references/REFERENCES.md` and the user's grill answers of 2026-12-05.

## Overview

A Bangkok developer owns a plot and wants to know, before paying an architect, how big, how tall
and what shape of building the law allows. The tool takes a plot drawn on a map, the road it
faces and a building type, and shows: the rules that apply (each traced to its clause), the 3D
space the building may fill, and three concept designs that fit, each with a checklist. It sits
on the real surrounding city in 3D and updates instantly when any input changes.

Scope is one zone done properly: **พ.5** (commercial, Bangkok Comprehensive Plan B.E. 2556). The
benchmark is Silicon Bricks' (SB) Concept Study demo plot on Ratchadamri Road.

## Clarifications

### Session 2026-12-05

- Q: Where should each design put its required parking? → A: Basements first (default 2 levels,
  editable 0–4, within the 6 m setback line), the remainder on above-ground podium parking floors
  drawn in 3D (mirrors SB: 264 below ground, 233 on 2 podium floors).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - From a drawn plot to its legal limits in 3D (Priority: P1)

A developer finds their land on a map (by searching a place or picking a preset), clicks its
corners to draw the plot outline, and marks which edge faces the road. The tool reads the zone
and the road's right-of-way width, shows them for confirmation, and then shows the rules that
apply and the allowed 3D space (envelope) on the real site: actual neighbouring buildings and
roads around the plot.

**Why this priority**: It answers the core question ("how big, how tall?") and carries the
brief's hardest requirements: any plot shape, real outline, real site, cited rules. Every later
story builds on it.

**Independent Test**: Load the Ratchadamri preset and confirm the rules table and envelope
match the benchmark numbers; draw an irregular plot and confirm the envelope follows its outline.

**Acceptance Scenarios**:

1. **Given** the map, **When** the user clicks 3 or more corner points and closes the shape,
   **Then** the plot is drawn, its area is shown in m² and in rai-ngan-wah, and corners can be
   dragged to correct it.
2. **Given** a drawn plot, **When** the tool reads its location, **Then** it shows the detected
   zone (with an override control) and a suggested road-facing edge with a prefilled
   right-of-way width and a note on where that width came from; the user can pick another edge
   and edit the width with −/+ controls.
3. **Given** the Ratchadamri preset (6,400 m², zone พ.5, 30 m road, hotel with retail below),
   **When** results show, **Then** the rules table reports maximum floor area 64,000 m² (FAR
   10:1), open space ≥ 1,920 m², a 6 m setback on all boundaries, and a height limit of 72 m at
   the street-side setback line rising toward the back of the plot.
4. **Given** any rule row, **When** the user opens it, **Then** they see the plain-English
   meaning, the clause reference, the original Thai sentence, and a link to the source document
   at that page.
5. **Given** an L-shaped or other non-rectangular plot, **When** the envelope is shown, **Then**
   its footprint follows the plot's real outline, inset by the setbacks, and its top follows the
   sloped height limit from the road.
6. **Given** the 3D view, **When** results show, **Then** the plot sits among the real
   surrounding buildings and roads (about 500 m around), existing buildings inside the plot are
   hidden, and a counter states how many neighbour heights come from map data versus estimates.

---

### User Story 2 - Three concept designs, each with a checklist (Priority: P2)

For the chosen plot, road and building type, the tool generates three concept designs (Slab,
Podium + tower, Stepped terraces), each sized to use as much legal floor area as the rules
allow while staying inside the envelope, compares them side by side, and gives each a
checklist of rule verdicts.

**Why this priority**: The brief requires "at least two designs that fit, each with a
pass/fail checklist". This is the second half of the core output.

**Independent Test**: On the Ratchadamri preset, confirm three designs appear; each passing
design lies inside the envelope, and its floor areas sum to its reported total.

**Acceptance Scenarios**:

1. **Given** results for a plot, **When** designs show, **Then** three designs appear as simple
   massings coloured by use, each labelled with floor count and height, plus a comparison of
   total floor area, FAR used, floors, height, units or rooms, parking required versus provided,
   and open space (m² and % of plot).
2. **Given** a design, **When** the user opens its checklist, **Then** every applicable rule
   shows one verdict: Pass, Fail (with the numeric gap, e.g. "needs road ≥ 18 m, have 12 m"),
   To settle (both readings shown, the stricter applied), or Checked later, on drawings.
3. **Given** a typology that cannot fit (e.g. a tower on a very small plot), **When** designs
   show, **Then** it appears marked as failing, with the reason, rather than being hidden.
4. **Given** any design, **When** its floors are listed, **Then** they sum exactly to the
   reported total floor area, including any parking levels.
5. **Given** a selected design, **When** the user views it in 3D, **Then** it is shown inside the
   translucent envelope on the real site.

---

### User Story 3 - Live what-if: road, building type and assumptions (Priority: P3)

The developer changes the road width, the building type (any of SB's six options), the plot
shape, or a modelling assumption, and everything (rules, envelope, designs, checklists)
updates at once with no reload. "Recommend one" picks the type that allows the most legal floor
area and says why.

**Why this priority**: The brief's "Live" requirement, and the clearest demonstration that each
rule visibly changes the answer.

**Independent Test**: On the Ratchadamri preset, step the road from 30 m to 12 m to 8 m and
switch the type from hotel to condo; verify each change updates all outputs instantly, with the
expected rule outcomes.

**Acceptance Scenarios**:

1. **Given** the Ratchadamri preset, **When** the road width is reduced to 12 m, **Then** the
   maximum floor area is capped at 30,000 m² (MR 33 ข้อ 2), the rules table names that clause as
   governing, and the envelope's height limit drops.
2. **Given** a road width below 10 m, **When** results update, **Then** buildings ≥ 23 m tall or
   ≥ 10,000 m² are not allowed, designs fall back to low-rise rules (height < 23 m, total floor
   area < 10,000 m², Bangkok ordinance setbacks), and the checklist states why.
3. **Given** the building-type selector, **When** the user picks any of: Office over retail,
   Residential condominium, Hotel with retail below, Retail and leisure, Mixed use, or Recommend
   one, **Then** the type-dependent rules change (land open space 30 % for housing vs 10 % for
   other uses, parking rates, use-in-zone road tests) and all outputs update.
4. **Given** "Recommend one", **When** results show, **Then** the tool names the type with the
   most legal floor area on this plot and road, with a one-sentence reason and no money figures.
5. **Given** the assumptions panel, **When** the user edits efficiency, average unit or room
   size, floor-to-floor heights, podium floors, basement parking levels, or the mixed-use split, **Then** unit/room
   counts, parking, heights and checklists update instantly.
6. **Given** any input change, **When** the update completes, **Then** no reload occurred and
   the previous camera view is kept.

---

### User Story 4 - Share an exact scenario (Priority: P4)

A user copies a link that reproduces the exact plot, road, building type and assumptions, so a
colleague or reviewer opens the same result.

**Why this priority**: Cheap, and it lets reviewers send the exact case they broke.

**Independent Test**: Configure a non-default scenario, open the copied link in a fresh browser
window, and compare the outputs.

**Acceptance Scenarios**:

1. **Given** any scenario, **When** the user copies its link and opens it elsewhere, **Then**
   the same plot, road, type, assumptions and results appear.
2. **Given** a damaged or tampered link, **When** it is opened, **Then** the tool says the link
   could not be read and loads the default preset instead of failing.

---

### User Story 5 - Gazette evidence crops (Priority: P5, stretch)

In each rule's detail drawer, the tool shows a cropped image of the official gazette or
ordinance page with the cited sentence boxed in red, as SB does.

**Why this priority**: It strongly increases trust in the numbers, but the core drawer (text,
clause, Thai sentence, page link) already makes every rule traceable. Built only after P1–P4.

**Independent Test**: Open the FAR rule drawer and confirm the crop shows the gazette page with
the ข้อ 22 para 3(1) sentence boxed.

**Acceptance Scenarios**:

1. **Given** a rule drawer, **When** opened, **Then** a crop of the source page is shown with
   the cited sentence boxed, and links to the full page.

---

### User Story 6 - Second zone ย.10 (Priority: P6, stretch)

Plots detected in (or overridden to) residential zone ย.10 use that zone's cited FAR (8:1), OSR
(4 %) and use rules, added as data with citations.

**Independent Test**: Set the Ratchadamri plot to ย.10 as a condo and confirm 51,200 m² maximum
floor area and ≥ 2,048 m² open space.

**Acceptance Scenarios**:

1. **Given** a plot in ย.10 as a condo, **When** results show, **Then** FAR 8:1 and OSR 4 % apply
   with their clauses cited.

---

### User Story 7 - Checklist export (Priority: P7, stretch)

The user downloads the rules and checklists of all designs as a spreadsheet-compatible file,
each row with its clause in Thai and English.

**Acceptance Scenarios**:

1. **Given** results, **When** the user exports, **Then** the file contains one row per rule per
   design with parameter, permitted, proposed, verdict and clause.

---

### Edge Cases

- **Crossing edges (self-intersecting outline):** the outline is shown in red with "Plot edges
  cross; drag a corner to fix"; the last valid result stays on screen, marked as out of date.
- **Fewer than 3 corners, or zero area:** drawing cannot be confirmed; the tool says why.
- **Setbacks consume the plot (too small or too thin):** "Setbacks leave no buildable area",
  with the shrunken (empty) outline drawn so the user sees why; designs show as not possible.
- **Road under 10 m:** high-rise and ≥ 10,000 m² buildings disallowed; low-rise rules apply
  (see US3 scenario 2).
- **Road 10 m to under 18 m:** total floor area capped at 30,000 m²; shown as the governing rule.
- **Plot frontage under 12 m:** high-rise and ≥ 10,000 m² buildings fail the frontage test.
- **Plot outside a supported zone:** notice "This zone's rules aren't loaded; showing พ.5 rules as
  a what-if." Results still show, clearly labelled.
- **Very large plot (e.g. > 10 ha):** still computed; designs may use only part of the plot, and
  this is stated.
- **Road width unknown from data:** the field is empty and required; results wait for it.
- **Concave plots and plots with very short edges:** envelope still follows the outline; no
  crash or spike artefacts.
- **Extreme assumption values (e.g. 0 % efficiency, 0 m² unit size):** rejected in place with
  the allowed range.
- **Site data unavailable or slow:** the plot, envelope and designs still work on a plain ground
  with a notice that the surrounding city could not load.
- **Corner plot or plot between two roads:** only one road is used; a notice says corner and
  two-road rules are not applied (a known gap).
- **Browser without 3D (no WebGL2), or 3D lost mid-session:** the 3D panel says "3D isn't
  available in this browser. Results are still shown."; rules, designs and checklists keep
  working.
- **Plot outside Bangkok (no zone data at all, e.g. Chiang Mai):** "This plot is outside the
  Bangkok plan area; showing พ.5 rules as a what-if." Results still show, clearly labelled.

## Requirements *(mandatory)*

### Functional Requirements

**Plot, location and road**

- **FR-001**: Users MUST be able to draw a plot of any simple polygon shape (3+ corners) on a
  map, and drag corners to edit it.
- **FR-002**: The system MUST offer one-click preset real plots in zone พ.5, including SB's
  Ratchadamri benchmark plot, at least one plot on a narrow road, and one non-rectangular plot.
- **FR-003**: Users MUST be able to search a place name to move the map.
- **FR-004**: The system MUST show plot area in m² and in rai-ngan-wah (1 rai = 1,600 m²,
  1 ngan = 400 m², 1 square wah = 4 m²).
- **FR-005**: The system MUST detect the plot's zone from its location where zone boundary data
  allows, and MUST let the user override it.
- **FR-006**: Users MUST select exactly one plot edge as the road frontage; the system MUST
  suggest the edge nearest a mapped road.
- **FR-007**: The system MUST prefill the road's right-of-way width where data allows, show the
  source of that value, and let the user edit it in whole-metre steps.
- **FR-008**: Users MUST be able to state whether the plot is within 500 m of a rail station
  platform (prefilled where data allows), because it relaxes certain use-in-zone road tests.

**Rules**

- **FR-010**: The system MUST apply these rule sets together and use the strictest where they
  overlap, showing which clause governed: Bangkok Comprehensive Plan B.E. 2556 (zone FAR, OSR,
  permeable green, use-in-zone tests, FAR bonus); MR 33 (high-rise and extra-large thresholds,
  road and frontage tests, 6 m setback, FAR ≤ 10:1, land open space); BMA Building Control
  Ordinance B.E. 2544 (height plane ข้อ 49, road setbacks ข้อ 50, open space ข้อ 52, openings and
  clear space ข้อ 54–55, parking ข้อ 84–86); MR 55 as a national cross-check.
- **FR-011**: For พ.5 the system MUST apply: FAR ≤ 10:1; OSR ≥ 3 % of total floor area; open land
  ≥ 30 % of plot when any part of the building is residential and ≥ 10 % otherwise (MR 33 ข้อ 6,
  BMA ข้อ 52; hotels count as non-residential "public buildings" per MR 55 ข้อ 1 and BMA ข้อ 5(109));
  planted permeable ground ≥ 50 % of the required open space.
- **FR-012**: The system MUST classify each design as high-rise (≥ 23 m) and/or extra-large
  (≥ 10,000 m²) and apply MR 33 when either holds; otherwise the low-rise Bangkok rules apply.
- **FR-013**: The system MUST apply the MR 33 road tests: high-rise or extra-large needs a
  frontage ≥ 12 m on a road with right-of-way ≥ 10 m, and a road ≥ 18 m when total floor area
  exceeds 30,000 m².
- **FR-014**: The system MUST apply the height plane: height at any point ≤ 2 × the horizontal
  distance, at right angles, from that point to the far side of the frontage road.
- **FR-015**: The system MUST apply the พ.5 use-in-zone tests for the selected uses, including:
  hotel > 80 rooms needs road ≥ 12 m, retail > 10,000 m² needs road ≥ 16 m, office > 10,000 m²
  needs road ≥ 12 m (plan ข้อ 22), each alternatively
  satisfied within 500 m of a station platform.
- **FR-016**: The system MUST compute required parking per use (condo 1 per unit; hotel 10 for the
  first 30 rooms, then 1 per 5 rooms up to 100, then 1 per 10; office 1 per 60 m²; retail 1 per
  20 m²), combine mixed uses per ข้อ 85 with fractions rounded up, and for large buildings
  (ข้อ 5(101): > 2,000 m², or ≥ 15 m tall with > 1,000 m²) take the greater of that sum and 1 per 120 m² of floor area (ข้อ 84(16)).
- **FR-017**: The FAR bonus (plan ข้อ 51–57, up to +20 %) MUST be off and shown as a To settle row
  explaining the conflict with MR 33's 10:1 cap in พ.5.
- **FR-018**: Every rule MUST carry a plain-English meaning, clause reference, original Thai
  sentence, and a link to its archived source document page (Constitution Principle I).
- **FR-019**: The rules MUST be held as per-zone, per-use data with citations, so a new zone is
  added as data.

**Envelope**

- **FR-020**: The system MUST compute the envelope from the plot's real outline: inset by
  setbacks (6 m on all sides for high-rise/extra-large; otherwise the Bangkok road and neighbour
  offsets) and capped by the height plane from the frontage road.
- **FR-021**: The system MUST show the envelope as a translucent 3D volume, labelled with its
  height at the street-side line and at the back of the plot.
- **FR-022**: Changing any rule input (outline, road width, zone, type) MUST visibly change the
  envelope or the limits where that rule binds.

**Designs and checklists**

- **FR-030**: The system MUST generate three designs (Slab, Podium + tower, Stepped terraces) for
  the current inputs, each maximising total floor area up to the governing cap while staying
  inside the envelope and meeting the open-space and permeable-green minimums.
- **FR-031**: Each design MUST stack uses according to the building type: a retail podium
  (default 2 floors, editable; none for pure condo or office), the primary use above; Mixed use
  splits retail, office and residential by editable percentages; Retail and leisure is all
  retail.
- **FR-031a**: Each design MUST place required parking in basement levels first (default 2,
  editable 0–4; basement footprint limited to the plot inset by the 6 m setback), and any
  remainder on above-ground podium parking floors that are drawn in 3D and count toward the
  design's height. All parking floor area counts toward total floor area.
- **FR-032**: Each design MUST report total floor area, FAR used, floors, height, units or rooms,
  parking required and provided, parking floor area and levels, and open space (m² and %).
- **FR-033**: Each design's floors (including parking levels) MUST sum exactly to its reported
  total floor area.
- **FR-034**: Each design MUST have a checklist with one verdict per applicable rule: Pass, Fail
  (with numeric gap), To settle (both readings, stricter applied), or Checked later, on drawings
  (fire, accessibility, energy code). No unchecked item may show as Pass.
- **FR-035**: If the environmental impact assessment (EIA) trigger source is archived during
  planning, designs that meet its thresholds MUST be flagged "Report required"; otherwise the EIA
  is listed as a known gap.
- **FR-036**: A typology that cannot fit MUST still be listed as failing with its reason.
- **FR-037**: "Recommend one" MUST evaluate every building type and select the one with the most
  legal floor area, with a one-sentence reason and no money figures. Ties (within 1 m², usually a
  shared cap) go to the type that leaves the most floor area for uses after parking, then to the
  selector's order (decision, user 2026-12-06).

**Real site**

- **FR-040**: The 3D view MUST show real surrounding buildings and roads within about 500 m of
  the plot, with road names labelled near the plot.
- **FR-041**: Buildings without a known height MUST receive an estimate, and the view MUST show
  a counter of measured versus estimated heights.
- **FR-042**: Existing buildings inside the plot outline MUST be hidden (the site is assumed
  cleared).

**Liveness, sharing, honesty**

- **FR-050**: Any change to plot, road, zone, station flag, building type or assumptions MUST
  update rules, envelope, designs and checklists without a page reload.
- **FR-051**: The current scenario MUST be encodable in a shareable link that reproduces it.
- **FR-052**: An always-visible assumptions list MUST state: 2556 plan in force, strictest rule
  wins, FAR bonus off, parking counted in floor area, one road only, the site assumed cleared, road
  assumed straight, neighbour openings assumed on all sides (3 m side setback), and the editable
  modelling defaults.
- **FR-053**: A persistent disclaimer MUST state: "Concept feasibility only, not legal or
  architectural advice. Confirm with the district permit office and a licensed architect."
- **FR-054**: Invalid inputs MUST produce in-place explanations per the Edge Cases; the tool MUST
  never crash, show a blank screen, or present stale results as current.
- **FR-055**: The interface MUST be in English, with Thai legal text quoted in rule details.

### Key Entities

- **Plot**: a closed outline of corner points on the map; area; location; detected and confirmed
  zone; station-proximity flag.
- **Road frontage**: the chosen plot edge; right-of-way width and its source; frontage length.
- **Zone**: code (e.g. พ.5), name, FAR, OSR, permitted-use conditions, each with a citation.
- **Rule**: a single regulatory limit or test; parameter, value or formula, applicability
  conditions (use, size, height, road), plain-English meaning, citation.
- **Citation / Source document**: document title, clause, Thai sentence, page, archived file
  reference (from `SOURCES.md`).
- **Building type**: one of six options, defining a use stack (podium uses, primary use, split).
- **Assumptions**: efficiency, average unit and room sizes, floor-to-floor height per use,
  podium floors, basement parking levels, parking area per space, mixed-use split; each with a
  default, allowed range and source note.
- **Envelope**: the 3D allowed space derived from plot, setbacks and height plane.
- **Design**: a typology instance; its floors (use, area, level), totals, unit/room and parking
  counts, open space; its checklist.
- **Checklist item**: rule, permitted value, proposed value, verdict, gap or explanation.
- **Site context**: surrounding buildings (outline, height, measured or estimated) and roads
  (centreline, name, width if known).
- **Scenario**: the full set of inputs, serialisable into a shareable link.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001 (benchmark accuracy)**: For SB's Ratchadamri plot (6,400 m², พ.5, 30 m road), the tool
  reports 64,000 m² maximum floor area, ≥ 1,920 m² open space, ≥ 960 m² permeable green, a 6 m
  setback, and 72 m height at the street-side setback line, matching the primary law and SB.
- **SC-002 (rules visibly change the answer)**: Stepping the road 30 m → 12 m → 8 m on that plot
  yields, respectively: 64,000 m² cap; 30,000 m² cap citing MR 33 ข้อ 2; no high-rise and
  < 10,000 m² allowed.
- **SC-003 (floor areas add up)**: In 100 % of generated designs across all presets and types,
  listed floors sum to the reported total floor area within 1 m².
- **SC-004 (designs fit)**: 100 % of designs reported as passing lie entirely inside the
  envelope and meet every computed minimum, verified by automated tests over the presets and at
  least 20 randomly generated valid plot shapes.
- **SC-005 (live)**: Every input change updates all outputs with no reload, and users perceive
  the update as immediate (within about 0.1 s) on an ordinary laptop.
- **SC-006 (smooth)**: Orbiting the 3D scene with the real site loaded stays smooth (≥ 30 frames
  per second) on a laptop with integrated graphics.
- **SC-007 (fast start)**: A first-time visitor sees the default preset's results within 5 s on a
  normal broadband connection.
- **SC-008 (unbreakable)**: Every edge case listed above produces its stated message, with zero
  crashes or blank screens, in an end-to-end test run.
- **SC-009 (traceable)**: 100 % of rule rows open to a clause, a Thai sentence and a working
  source link; 0 rule values lack a citation.
- **SC-010 (first-use clarity)**: A first-time user can go from opening the link to seeing three
  designs for a plot they drew in under 3 minutes, without instructions.

## Assumptions

- The Bangkok Comprehensive Plan B.E. 2556 remains in force (the 4th-revision draft is expected
  late 2027); laws are as archived on 2026-12-05.
- "Road width" means right-of-way (เขตทาง) per the BMA ordinance definition.
- Parking floor area counts toward total floor area. Basis: FAR covers "every floor of every
  building" (plan ข้อ 4), and plan ข้อ 54 explicitly exempts from FAR only *extra public* parking
  provided near rail stations, which implies ordinary parking counts.
  The MR 33 6 m setback also applies below ground.
- Editable modelling defaults (labelled as assumptions, not law): 75 % efficiency, 45 m² average
  condo unit, 40 m² average hotel room, 2-floor retail podium, 2 basement parking levels (0–4),
  30 m² gross floor area per parking
  space (stall plus aisle share), floor-to-floor height of 3.2 m (residential, hotel), 4.0 m
  (office), 4.5 m (retail) and 3.0 m (parking). Sources for these are sought during
  planning.
- Only one frontage road is used; corner and two-road rules (MR 55 ข้อ 45–46, BMA ข้อ 51) and the
  80 m-road exception (BMA ข้อ 49 para 2) are not applied. SB's reference tool also uses one road.
- Out of scope (non-goals): budget, construction cost and residual land value; shadow studies;
  detailed fire, accessibility and energy-code checks (listed as "Checked later, on drawings");
  title-deed or map-link lookup; accounts and login; Thai-language interface; airport and
  Rattanakosin height-control zones; planned road-widening reserves.
- Users are on a modern desktop or laptop browser; phone layouts are not a target.
- Zone boundaries, road widths, station locations and neighbouring building data come from
  public map or government data chosen in Stage 2; where absent, the user supplies or confirms
  the value.
