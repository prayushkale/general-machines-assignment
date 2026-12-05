# Judge 1 verdict (round 1, blind)

Inputs read: brief.md (with Addendum), TECH_RESEARCH.md §1–§6, spec.md, constitution.md, Label-X/Y/Z.
Word counts (tokens containing a letter or digit, so table pipes are left out): X 1,170, Y 1,210, Z 366. All are within 1,300.

## Spot checks (3)

1. **Cloudflare SPA trap (Y).** Confirmed. With `not_found_handling: "single-page-application"`, a request that matches no file gets `index.html` with **200 OK** ([Cloudflare SPA routing docs](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)). So a wrong data path really does look like success. This is a real finding that X and Z both missed.
2. **Feature-state hiding (X and Y).** Context7 `/maplibre/maplibre-gl-js` shows that `setFeatureState` goes through `updatePaintArrays` (`program_configuration.ts`), which rewrites paint arrays directly. That supports X's "no re-tiling" claim and settles the item Y marked (unverified). Neither source showed `fill-extrusion-height` itself listed as feature-state-capable. Y calls that "verified" and X calls it "unverified", so X is the more careful one on this point.
3. **TypeScript 6.0 defaults (X).** `strict` now defaults to true and `types` defaults to `[]`: confirmed ([TS 6.0 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/) and secondary write-ups). I could not confirm `noUncheckedSideEffectImports` defaulting to true, yet X lists it as "verified". Y marked the whole item (unverified), which is safe.

## Scores (1–10)

| Criterion | X | Y | Z |
|---|---|---|---|
| 1. Correctness vs spec / constitution / current stack | 6 | 9 | 3 |
| 2. Evidence & honesty | 8 | 8 | 4 |
| 3. Actionability (early proof + stage; kill criteria) | 9 | 9 | 2 |
| 4. Cost-fit to ~1.5 days | 9 | 8 | 7 |
| 5. Beginner clarity & word limit | 6 | 8 | 6 |
| **Total / 50** | **38** | **42** | **22** |

## Ranking

**1st Y > 2nd X > 3rd Z**

- **Z** is effectively the old §7. It ignores the Addendum: it relies on "own ingest first", which is the superseded GitHub Actions plan, and on 14k buildings. It recommends a **debounce**, which conflicts with SC-005 / Principle III. It has no build stages, no kill criteria, and an unsupported claim ("MapLibre handles city-scale extrusions routinely") that it uses to rate 30 fps as Low risk.
- **X** is strong and tightly evidenced, but its envelope fix has a logic error. It clamps the signed distance `d` at 0 and calls this "lower height = stricter". In fact `max(d, 0) ≥ d`, so clamping *raises* the allowed height on the road side. That is less strict, which breaks Principle II and FR-014 in the very fix meant to protect them. It also adds a needless half-plane cut. X ships only the zone polygons near the extract, so a Bangkok plot in another zone gets "no zone data, pick one" instead of the spec's own edge-case text ("showing พ.5 rules as a what-if"). Its six-column tables are hard for a beginner to read.

## Why Y wins

Y attacks the stack as it stands after the Addendum. It covers all five focus items, each with a cited clause, a cheap fix, a staged early proof and a kill criterion where needed, and it gets the hardest correctness point right. Using the signed `d` with no clamp keeps the roof a single exact plane. It also gives the lower, stricter height on the road side, because the distance to the far side of the road really is `W + d`. That satisfies Principle II and §5 without extra geometry. Y makes two findings the others miss. The first is the SPA trap: a missing data file returns `200` + `index.html`, which I verified, and Y fixes it by schema-checking every data file, a direct FR-054 "never stale/blank" safeguard. The second is that a plot in another Bangkok zone would wrongly read "no zone data"; Y fixes it by snapshotting all of layer 8 and loading it only when needed, which keeps SC-007 safe. Y also states the right test conditions for SC-006: a headed browser on a named integrated-graphics laptop, with headless runs not counting. It says clearly that GitHub Actions has no value now, and it adds the Stage 3 `plan.md` items (throttle profile, test laptop) that make the proofs repeatable. The bullet layout for the focus items is easier for a beginner to follow than X's wide tables.

## Biggest remaining flaw in the winner

Y's fix for "outside the pre-built area" adds new scope: a city-wide layer-8 snapshot whose **size is unmeasured** and which depends on the same Thai-IP/VPN fetch. Yet it has no size cap, no load-time kill criterion and no stated fallback if that file turns out large or the VPN window fails. Y also labels `fill-extrusion-height` feature-state support "verified" without a citable source. Tighten both: give the lazy zone file a size or time budget with a fallback (KNS city-wide copy, or พ.5-only plus the what-if notice), and cite or downgrade the feature-state claim.
