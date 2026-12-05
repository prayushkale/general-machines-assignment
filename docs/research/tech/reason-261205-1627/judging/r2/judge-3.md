# Judge 3 verdict: round 2 (blind)

Inputs read: `brief.md` (with Addendum), TECH_RESEARCH.md §1–§6, `spec.md`, `constitution.md`, and Label-X/Y/Z only.
Real-word counts (tokens containing a letter or digit): X 1,287, Y 1,289, Z 1,210. All are within the 1,300 limit.

## Spot-checks (Context7)

1. **Cloudflare SPA trap** ("a missing file returns `index.html` with `200 OK` under `single-page-application`"): **confirmed** by the Cloudflare Workers static-assets / SPA routing docs. Y and Z cite it as verified, which is correct. X marks it (unverified): honest, but it under-verifies.
2. **Feature-state repaint path** (Y: "a state change rewrites paint values without re-processing data [program_configuration.ts]"): **confirmed**. `Tile.setFeatureState` leads to `updatePaintArrays`, which recomputes the state-dependent paint arrays directly.
3. **Custom layer GL state and context loss** (X: MapLibre sets defaults before a custom layer draws and restores state after [draw_custom.ts]; on context loss MapLibre rebuilds its style and our layer must be re-added): **draw_custom.ts claim confirmed** (`setCustomLayerDefaults` → `render` → `setBaseState`). **Context loss: largely confirmed.** `_contextLost` snapshots and destroys the style and warns about "unrestorable layers". `_contextRestored` rebuilds the style from the snapshot. The exact `style.load` event name was not confirmed.

No invented numbers were found in any candidate. All three reuse §3.2/§3.6 measurements correctly (812 buildings / 1.13 km² ≈ 720 per km²; ×10.6 km² ≈ 7.6k; ×37.5 km² ≈ 27k).

## Geometry check (criterion 1)

- **Height plane.** All three require a signed distance to the infinite frontage line. This is both the correct planar form and the stricter reading. Using the infinite line gives a smaller distance, and so a lower height, than distance to the edge segment for points beyond the frontage ends. A negative `d` gives a lower height. X and Y also cut the envelope where `h ≤ 0` (`d ≤ −W`). Y states this most precisely. Z keeps the sign but never handles `h ≤ 0`. Hand check: the 80 × 80 m fixture's back setback line is at `d = 74`, so `2 × 104 = 208 m`, as X and Y state.
- **Setbacks.** §5 uses one `InflatePaths` distance for every edge. That fails FR-020's low-rise case: road offset on the frontage, neighbour offsets elsewhere (SC-002, 8 m road). It also hides a loop: the 6 m rule depends on the design's class.
  - **X and Y** both fix this with per-edge strips subtracted by Clipper2, plus one envelope per design class.
  - **Y's proof fixture is correct and well chosen.** A 40 × 40 m square minus a 20 × 20 m corner, inset 6 m, gives 28² − 20² = **384 m²**. This equals the miter result. The square kept at the inside corner is stricter than the exact quarter-circle by about 7.7 m².
  - **Y's test is stronger.** Its fast-check samples points along the result's edges. X checks vertices only, which can miss an edge that passes close to an inside (reflex) corner.
  - **X has two slips.** It says half-planes would "wrongly fill" concave plots; they over-cut them. It also omits the ≥ 10,000 m² extra-large trigger.
  - **Z** does not address per-edge setbacks or the class loop at all.

## Scores

| Criterion | Label-X | Label-Y | Label-Z |
|---|---|---|---|
| 1. Correctness vs spec/constitution/current stack (incl. height plane + setbacks) | 8 | 9 | 6 |
| 2. Evidence & honesty | 8 | 9 | 7 |
| 3. Actionability (early proofs, stages, numeric kills → named fallbacks, ~1.5-day plan) | 8 | 9 | 7 |
| 4. Cost-fit | 9 | 9 | 9 |
| 5. Clarity for a beginner + ≤ 1,300 words | 7 | 7 | 9 |
| **Total /50** | **40** | **43** | **38** |

Notes:
- **X.** Strong geometry and a good proof table: p95 frame time with a 2× margin on the Mac, 64-bit origin. It also has the best break-attempt table. Weaknesses:
  - Vertex-only setback test.
  - The "fill" wording slip; extra-large omitted.
  - The SPA trap is left unverified although it is checkable.
  - The proof plan totals about 9.5 h and gives the break suite no time budget.
- **Y.**
  - **Geometry and plan.** Same geometry as X, plus a hand-computable fixture for the strip method, edge sampling, explicit `d = −W` cut, and the extra-large trigger in the attack. Its six-row plan totals about 12 h, roughly 1.5 days for one person, ordered with the VPN-dependent snapshot first. Every performance row has a numeric kill and a named fallback.
  - **Sources.** Its verified claims each carry their own source. It is honest where unverified, perhaps too cautious on feature-state for `fill-extrusion-height`.
  - **Clarity.** Dense in places, e.g. the babylon.js / `defaultProjectionData.mainMatrix` citation.
- **Z.**
  - **Strengths.** The clearest, best-paced prose. It organises around the five focus items, defines terms well, and catches the SPA trap.
  - **Correctness gaps.** It leaves §5's single-distance inset and the class loop unaddressed (FR-020/SC-002). It has no `h ≤ 0` handling.
  - **Weak kills.** Kill criteria are looser: median fps instead of p95, and "compute over 100 ms" leaves no room for drawing.
  - **Plan and sources.** No consolidated, time-budgeted plan. Its "(verified)" claims rely on one blanket source line, not per-claim sources.

## Ranking

1. **Label-Y** (43)
2. **Label-X** (40)
3. **Label-Z** (38)

## Why Y wins

Y gets the geometry most fully right. It keeps a signed `d` to the infinite frontage line (the stricter reading) and gives an explicit `d = −W` cut. It adds per-edge setback strips, proven by a correct hand-computable fixture (384 m², matching miter joins). Its fast-check samples along edges instead of trusting vertices. Two class envelopes break the high-rise loop. It pairs this with the most runnable plan: a six-row, about 12-hour, one-person proof schedule with stage, method and a numeric kill → named fallback for each performance item (SC-005/006/007). Its new library claims carry their own sources, and the two I spot-checked hold: the Cloudflare SPA `200 OK` trap and the feature-state repaint path. X is close behind with equivalent core geometry but weaker tests and evidence. Z reads best but skips the per-edge setback problem.

## Biggest remaining flaw in the winner

Y's two-envelope split names the second envelope "low-rise (cap below 23 m)". MR 33's 6 m all-round setback also applies to extra-large buildings (≥ 10,000 m²) under 23 m. Y names that trigger in the attack but does not carry it into the fix. Unless the low-rise envelope also caps total floor area below 10,000 m², or extra-large designs are routed to the 6 m envelope, a low, very large design could pass with setbacks smaller than the law requires. That breaks Principle II (strictest rule wins) and SC-004. Lesser issue: SC-006 still has no named Intel/AMD-graphics test laptop.
