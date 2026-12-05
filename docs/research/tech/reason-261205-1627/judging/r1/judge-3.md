# Judge 3 verdict: round 1 (blind)

Inputs read: `brief.md` (including the Addendum), TECH_RESEARCH.md §1–§6, spec.md, constitution v1.0.0, Label-X/Y/Z.

## Spot-checks (3, via Context7)

1. **Cloudflare SPA trap (Y).** Confirmed. Workers docs: with `not_found_handling = "single-page-application"`, a request that does not match a static asset gets `index.html` with `200 OK`. This is a real FR-054 trap: a missing data file looks like success.
2. **TypeScript 6.0 defaults (X marks them verified, Y marks them unverified).** Confirmed by the TS 6.0 release notes: `types` now defaults to `[]`; `strict` and `noUncheckedSideEffectImports` now default to `true`. X is right and more specific. Y is honest but left a checkable fact unchecked.
3. **Feature-state hiding (X and Y).** Confirmed. MapLibre `program_configuration.ts` `updatePaintArrays` recomputes paint arrays straight from the new state, with no re-tiling. So X's "verified" label is accurate. Y labels the same point "(unverified)", which is too cautious but still honest.

## Scores (1–10)

| Criterion | X | Y | Z |
|---|---|---|---|
| 1. Correctness vs spec, constitution and current stack (§1/§3.6) | 6 | 9 | 3 |
| 2. Evidence and honesty | 9 | 8 | 3 |
| 3. Actionability (early proof + stage; kill criteria) | 8 | 9 | 2 |
| 4. Cost-fit to ~1.5 days | 8 | 8 | 7 |
| 5. Clarity for a beginner; ≤ 1,300 words | 6 | 8 | 7 |
| **Total** | **37** | **42** | **22** |

Word counts: X has 1,293 by `wc` (about 1,170 real words). Y has 1,303 by `wc`, but table pipes inflate that count; it has about 1,210 real words, so it is borderline but within the limit. Z has 444 by `wc`.

## Ranking

**1st Y > 2nd X > 3rd Z**

## Why Y wins

Y is the only candidate whose fixes are both correct and complete against the spec as written.

- **Height plane (§5).** Y uses the signed distance `d` with **no clamp**. That keeps one exact plane. It also gives the stricter (lower) height on the road side, as Principle II requires. X instead clamps `d` at 0 and claims this is "stricter". In fact the clamp *raises* the allowed height wherever `d < 0`. That breaks Principle II and adds an unneeded half-plane cut.
- **Plots in other Bangkok zones.** Y spots that the spec's edge case needs the full official zone layer to tell a plot in another zone from a plot outside Bangkok: "This zone's rules aren't loaded; showing พ.5 rules as a what-if". Y lazy-loads that layer, so SC-007 is not hurt. X ships only the zones near the extract. It then promises a what-if notice that its data cannot trigger.
- **Never crash, never blank (FR-054).** Y adds the verified Cloudflare SPA `200 OK` trap, schema checks on data files, separate failure for the results and 3D panels, and a catch around the map's draw loop.
- **Addendum and data quirks.** Y handles the 9998-storey sentinel and the BMA-plus-OSM duplicate buildings. It states plainly that the GitHub Actions ingest has no value now.
- **Honest test conditions.** Y says headless browser runs don't count for frame rate. It has Stage 3 write the broadband throttle profile and the test laptop into `plan.md`, because the spec gives no number for either.

Its five focus items are short bullets with a kill criterion each, which a beginner can read more easily than X's six-column tables.

X has the strongest evidence. All three of its "verified" claims check out. But its plane clamp is a correctness error on a NON-NEGOTIABLE-adjacent rule path, and its zone-data scope contradicts its own notices.

Z restates the pre-Addendum verdict. It says "own ingest first", keeps "14k buildings" and "debounce corner drags" (which adds delay against SC-005), and has no kill criteria and almost no early proofs with stages. It also admits the reasoning loop was not run.

## Biggest remaining flaw in the winner (Y)

Y's unclamped signed `d` has no lower bound. If a concave plot reaches more than `W` past the frontage line on the road side (`d < −W`), then `h = 2(d + W)` goes to zero or below. The single "exact" roof plane then dips under the ground. Y gives no cut at `h = 0` (§5 step 5's half-plane tool would do it), no "no buildable height here" message, and no test case for it. So SC-008 and FR-054 ("never crash, no artefacts") are not yet covered for that shape.
