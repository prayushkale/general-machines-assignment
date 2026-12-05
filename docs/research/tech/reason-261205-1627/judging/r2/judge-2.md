# Judge 2 verdict (round 2, blind)

Inputs read: `brief.md` (with Addendum), TECH_RESEARCH.md §1–§6, spec.md, constitution v1.0.0, Label-X/Y/Z.
Word counts (tokens containing a letter or digit, markdown symbols excluded): X 1,286, Y 1,288, Z 1,210. All are within 1,300.

## Spot checks (3)

| Claim | Candidate(s) | Result |
|---|---|---|
| `fill-extrusion-height` supports `feature-state` | Z "(verified)", X cites style spec, Y "(unverified)" | **True**: MapLibre style spec, Layers › fill-extrusion-height ("Supports feature-state and interpolate expressions") (Context7 `/websites/maplibre_maplibre-style-spec`) |
| `not_found_handling: single-page-application` returns `index.html` with `200 OK` for a missing file | Y cites docs, Z "(verified)", X "(unverified)" | **True**: developers.cloudflare.com/workers/static-assets/routing/single-page-application (Context7 `/llmstxt/developers_cloudflare_workers_llms-full_txt`) |
| `antialias` moved into `canvasContextAttributes` in v5; babylon example reads `args.defaultProjectionData.mainMatrix` and warns about jitter at Mercator scale | Y | **True**: maplibre-gl-js CHANGELOG v5.0.0 (#5196); `test/examples/add-a-3d-model-with-babylonjs.html` (Context7 `/maplibre/maplibre-gl-js`) |

No candidate stated a checked fact that turned out false. The differences are in how carefully each one labelled and cited its claims.

## Geometry check (the deciding axis)

- The FR-014 plane is `h = 2(d + W)`. Here `d` is the **signed** distance from the **infinite** frontage line. This is the correct geometry, because the far side of the road is the frontage line moved out by W. It is also the stricter reading, because distance to the edge *segment* is always ≥ distance to the line. All three candidates get this right.
- `h ≤ 0` where `d ≤ −W`. A concave plot whose frontage-line extension cuts through it can reach that region. Random-plot fuzzing will hit this case. **X** and **Y** cut the envelope there (Y states the exact cut line, `d = −W`). **Z** says "no clamp" and does not handle it, so the roof can go below ground.
- **Per-edge setbacks plus the high-rise/low-rise loop.** §5 step 2 uses one `InflatePaths` distance for every edge. FR-020 and SC-002 (the 8 m road case) need a different offset on each edge. Whether a building is high-rise depends on the design, and the design depends on the envelope. **X** and **Y** catch both problems: strips subtracted with a Clipper2 difference, and two envelopes. **Z** misses both.
- I checked Y's fixture: an L-shape, 40 × 40 m minus a 20 × 20 m corner, inset 6 m with miter joins, gives 28² − 20² = **384 m²**. Y is also right that the miter join's square at an inside corner is stricter than the true round distance. X's "half-planes would wrongly **fill** concave plots" should say "cut", and X never says how far its strips extend past the edge ends. Y specifies both correctly.
- Hand-computed proofs: X and Y check against values worked out by hand (72 m and 208 m). Z's "roof = formula at sampled points" re-runs the same formula, so it cannot catch an error in that formula.

## Scores (1–10)

| Criterion | Label-X | Label-Y | Label-Z |
|---|---|---|---|
| 1. Correctness vs spec/constitution/current stack (incl. height plane & setbacks) | 8 | 9 | 6 |
| 2. Evidence & honesty | 7 | 9 | 7 |
| 3. Actionability (early proofs, stage, numeric kills → named fallbacks, ~1.5-day plan) | 8 | 9 | 6 |
| 4. Cost-fit | 9 | 9 | 8 |
| 5. Clarity for a beginner and the ≤ 1,300-word limit | 7 | 7 | 9 |
| **Total /50** | **39** | **43** | **36** |

Notes:
- **X:** strong geometry and a good break-attempt table, including the plot that spans two zones. Weaknesses:
  - The context-loss claim ("MapLibre rebuilds its style; re-add on `style.load` [events.ts]") is stated as fact with a thin citation, while the SPA 200 behaviour, which is true and easy to check, is left unverified.
  - The plan is ~9.5 h and leaves the SC-008 break suite out of the timed proofs.
- **Y:**
  - Every cited source I checked is accurate.
  - Its one "(unverified)" (feature-state on height) is cautious but in fact true.
  - It has a ranked six-proof plan of ~12 h with p95 kills tied to named fallbacks, a break suite (#6), and the correct strip and `d = −W` definitions.
- **Z:**
  - The clearest prose, and the only one that notes the map draw loop needs its own error catch.
  - But it misses per-edge setbacks, the high-rise/low-rise loop and the `h ≤ 0` case.
  - Its "(verified)" tags give no per-claim source, only a header line.
  - It has no ranked or timed plan, and it uses a median frame-rate kill where SC-006 needs a worst-case measure such as p95.
  - "Antialiasing off" is offered as a fallback, but it is already off by default.

## Ranking

**1st: Label-Y. 2nd: Label-X. 3rd: Label-Z.**

## Why Label-Y wins

Y has X's geometry fixes and states them more exactly:
- signed distance to the infinite line;
- corners reordered counter-clockwise;
- an explicit cut at `d = −W`;
- strips of a stated size, with the correct reason for not using unbounded strips or half-planes;
- two envelopes to break the high-rise/low-rise loop.

It adds a hand-checkable 384 m² setback fixture, and its fuzz test samples points along edges rather than only at corners. Its new library claims carry precise sources, and all of the ones I spot-checked are accurate. Its proof plan is ranked and timed (~12 h, one person). Each performance proof has a numeric p95 kill tied to a named fallback, and the plan includes a timed break suite for SC-008. It fits the stack as it now stands (Thai-IP snapshot, BMA buildings, lazy city-wide layer 8, dropping GitHub Actions) and stays under the word limit.

## Biggest remaining flaw in the winner

Y claims its per-edge strip setback is always stricter, but it is not when neighbouring edges have different offsets. At an inside corner, a strip drawn only on the inner side of the larger-offset edge misses a small area. That area lies behind that edge's line, closer than its offset to the shared corner, but outside the smaller-offset edge's strip. So the envelope is slightly too generous there. Only Y's edge-sampled fuzz test would catch this. It needs a stated fix (for example, a round or square cap of the larger offset at each inside corner) or an explicit test fixture. A secondary flaw: the text is dense for a beginner and sits at the word limit.
