# Judge 1 verdict (round 2, blind)

Inputs read: brief.md (incl. Addendum), TECH_RESEARCH.md §1–§6, spec.md, constitution.md, Label-X/Y/Z.md.
Word check (tokens containing a letter or digit, table pipes stripped): X ≈ 1,286, Y ≈ 1,288, Z ≈ 1,210. All within 1,300.

## Spot-checks (Context7)

1. **Cloudflare SPA trap** (Y and Z say verified; X says unverified). Cloudflare Workers docs (SPA routing page): with `not_found_handling: single-page-application`, "when an incoming request does not match a file in the `assets.directory`, Workers will serve the contents of the `/index.html` file with a `200 OK` status". For an assets-only project this holds. **Confirmed.** Y and Z are right. X was honest but marked as unverified a fact it could have checked.
2. **Feature-state skips data re-processing** (Y cites `program_configuration.ts`; Z marks it unverified). The source shows `updatePaintArrays` recomputing per-feature paint arrays directly from the new state. **Confirmed for paint values.** Y's citation holds. Whether `fill-extrusion-height` reads feature-state was not settled by my lookup. Z says verified, X cites the style spec, Y says unverified. Not penalised.
3. **Antialiasing is opt-in** (Y, CHANGELOG v5.0.0). Every official MapLibre example sets `canvasContextAttributes: {antialias: true}` explicitly. **Consistent.**

## Geometry check (my own working)

- **Height plane.** X and Y use a signed distance to the infinite frontage line, positive on the plot side. That is the legally stricter reading of FR-014: the distance to a line is never more than the distance to a segment, and plot parts in front of the line get a lower height. It also keeps the roof one true plane. Both cut the plot where `h` ≤ 0, so the roof never goes underground. Z also uses signed `d` with no clamp, which is correct, but it does not handle `h` ≤ 0. That case is rare.
- **Setbacks.** One `InflatePaths` distance cannot express FR-020's low-rise case: the road offset on the frontage, neighbour offsets on the other edges. There is also a loop: the setback depends on the design class, and the class depends on the height. Only X and Y catch both. Y's fix is the most precise: finite strips, each extended past both ends by its own offset, so they are stricter at inside corners.
- **Y's worked example.** The plot is a 40 × 40 m square with a 20 × 20 m corner removed, inset 6 m. Y gives 784 − 400 = **384 m²** and says this matches a miter join. I re-derived it and it is correct. A round join, the exact Minkowski inset, would give about 391.7 m², so miter is the stricter side.
- **Other differences.** X's "half-planes would wrongly *fill* concave plots" is wrong: they would wrongly *cut* them. Y states it correctly. Y also names both MR 33 triggers (≥ 23 m or ≥ 10,000 m²). X names only ≥ 23 m.
- **Two-zone plots.** X takes the "majority zone" for a plot spanning two zones. That is not Constitution II's "stricter one applied".

## Scores (1–10)

| Criterion | X | Y | Z |
|---|---|---|---|
| 1. Correctness vs spec, constitution and current stack (incl. height plane and setbacks) | 8 | 9 | 6 |
| 2. Evidence and honesty | 7 | 8 | 7 |
| 3. Actionability (proofs, stages, kill criteria, 1.5-day plan) | 9 | 9 | 6 |
| 4. Cost-fit | 9 | 9 | 9 |
| 5. Clarity for a beginner and the word limit | 7 | 7 | 9 |
| **Total /50** | **40** | **42** | **37** |

Notes:
- **X.** Strong geometry and a ranked proof table with hours and named fallbacks. Weaknesses:
  - the "fill" wording error;
  - only one MR 33 trigger named;
  - majority-zone is not the strictest rule;
  - it marks the SPA trap unverified when it is checkable;
  - its context-loss claim ("layers must be re-added on next `style.load`") carries a source that likely does not show that.
- **Y.** The most correct geometry, with a hand-checkable numeric fixture. Its sources are attached inline and accurate (two confirmed). Its proof plan has six rows, about 12 hours, including a break suite and the VPN dependency. Weaknesses:
  - it is dense;
  - its babylon.js example citation supports the matrix field, not the jitter claim.
- **Z.** The clearest and shortest. It derives exactly how the ~14k figure was made, and shows why the BMA data gives ~27k. Weaknesses:
  - it misses per-edge setbacks and the design-class loop (FR-020, SC-002);
  - its SC-007 kill fallback (ship the site file in rings) does not fix a results-first failure;
  - it uses median fps (lets stutter through) rather than p95;
  - it has no consolidated, timed proof plan;
  - its "(verified)" tags carry no inline source.

## Ranking

**1st Y > 2nd X > 3rd Z**

## Why Y wins

Y is the only candidate whose geometry is both legally strictest and demonstrably right:
- a signed distance to the infinite frontage line;
- an explicit cut at `d = −W`;
- per-edge finite setback strips that err strict at inside corners;
- both MR 33 triggers named.

Its 384 m² fixture checks out by hand. Every library claim it marks as verified carries a source, and the two I spot-checked (Cloudflare's SPA `200 OK` fallback, MapLibre's feature-state paint path) are correct. Its six-step proof plan has stages, hours (about 12, so about 1.5 days for one person) and numeric kill criteria, each tied to a named fallback. It covers all five focus items and all six attacked choices without inventing a swap. X is close, but it has a wording error on half-planes, names only one MR 33 trigger, and chooses a non-strict majority zone. Z reads best but misses the per-edge setback problem entirely.

## Biggest remaining flaw in the winner

The SC-006 proof rests on an unverified assumption: that an Apple-silicon Mac at 16.7 ms is a fair stand-in for "a laptop with integrated graphics". No Intel or AMD test machine is secured or named. So the one performance target most likely to fail may never be measured on the hardware the spec names. A 30 fps pass on the Mac would not show that SC-006 is met.
