# Judge 2 verdict (round 1, blind)

Inputs read: `brief.md` (including the Addendum), TECH_RESEARCH.md §1–§6, spec.md (Edge Cases, FR-001–055, SC-004–010), constitution.md, and Label-X/Y/Z. No other run files were opened.

Spot-checks (3, Context7):
1. **Y: the Cloudflare SPA trap.** Confirmed. With `not_found_handling: "single-page-application"`, a request for a file that does not exist gets `/index.html` with `200 OK` (Cloudflare static-assets docs).
2. **X: feature-state updates rewrite paint arrays with no re-tiling (`program_configuration.ts`).** Confirmed. `updatePaintArrays` recomputes the arrays straight from feature state.
3. **Y: `fill-extrusion-height` accepts feature-state ("verified").** Not confirmed. The Context7 snippets show data expressions for this property but do not show its feature-state support. The claim is plausible but cannot be traced from the text.

Word counts (raw `wc -w` / tokens containing letters or digits): X 1293 / 1169, Y 1303 / 1210, Z 444 / 366. Y is 3 tokens over the limit on a strict raw count but under it on real words.

## Scores (1–10)

| Criterion | X | Y | Z |
|---|---|---|---|
| 1. Correctness vs spec, constitution and the current stack (§1/§3.6) | 6 | 9 | 3 |
| 2. Evidence and honesty | 8 | 8 | 4 |
| 3. Actionability (early proofs with stage; kill criteria) | 9 | 9 | 2 |
| 4. Cost-fit to ~1.5 days | 8 | 8 | 7 |
| 5. Clarity for a beginner and the word limit | 7 | 8 | 6 |
| **Total / 50** | **38** | **42** | **22** |

### Main reasons for each score
- **X**
  - It has a sign error on the height plane. Clamping `d` at 0 raises the allowed height where `d` < 0, from `2(d+W)` to `2W`. That makes the rule less strict, which breaks Principle II and FR-014, yet X justifies the clamp as "lower height = stricter". It also adds an extra cut that §5 does not need.
  - It ships "only zone polygons near the extract". A Bangkok plot in another zone then cannot get the spec's "showing พ.5 rules as a what-if" notice, because there is no polygon to detect the zone. It would get "no zone data", which the Edge Cases do not allow.
  - Otherwise it is strong: three clear kill criteria, verified claims backed by named source files, context-loss handling, and the TS 6.0 defaults.
- **Y**
  - It gets the plane right: signed `d` with no clamp keeps one exact plane, gives a stricter height, and stays simpler.
  - It fixes the zone-coverage hole: the whole of layer 8 is snapshotted and lazy-loaded, so SC-007 is untouched.
  - It finds a real, verified FR-054 trap (the SPA `200 OK` for a missing data file) and fixes it with one strong measure: a schema check on data files too.
  - It covers the snapshot fallbacks fully: the 9998 sentinel, zones falling back to the KNS copy, and buildings falling back to OSM only. It answers the Addendum's question on GitHub Actions directly ("no value now").
  - It adds a caveat that headless browsers may render in software, so a headless fps result proves little.
  - It asks Stage 3 to write the broadband profile and the test laptop into `plan.md`, which makes SC-006 and SC-007 testable.
  - Its five focus items read more easily than X's wide tables.
- **Z**
  - It attacks the superseded stack: "own ingest first", ~14k buildings, and no Thai-IP snapshot, the BMA building survey or the privacy whitelist. That ignores the Addendum.
  - It proposes "debounce corner drags", which works against SC-005.
  - It rates the 30 fps and 0.1 s risks as Low with no measurement and no kill criteria, and gives early-proof stages for almost nothing.
  - It asserts "MapLibre handles city-scale extrusions routinely" without verifying it or marking it (unverified).
  - It says the reason loop was not run, so it is out of scope for this brief.

## Ranking

**1st: Y > 2nd: X > 3rd: Z**

## Why Y wins

X and Y share the same skeleton: results first with code-splitting, per-frame updates, feature-state hiding, a schema check, a Thai-IP snapshot with sha256, and six "amend" items. On actionability and cost they are close to equal. Y wins on correctness, which is the criterion that matters most for a law-traceable tool.
- **Height plane.** X's "signed `d`, clamped at 0" makes the allowed height *higher* than the formula wherever the plot reaches the road side of the frontage line. That breaks Principle II (strictest rule wins) under a justification that says the opposite. Y's "signed `d`, no clamp" is stricter, keeps a single exact plane, and needs no extra cut.
- **Zones outside the extract.** Y also closes X's gap on plots in other Bangkok zones by lazy-loading the whole of layer 8, which the spec's Edge Cases need.
- **A new, verified failure mode.** Y adds the SPA trap: a missing data file comes back as `200 OK` with HTML, so a broken data path looks like success and could show a blank or stale result (FR-054).
- **Beginner clarity.** Y explains more terms in plain English (antialiasing, headed browser, lazy-load). Its five focus items map one-to-one onto the brief's Focus list, so it is easier to check against the brief.

## Biggest remaining flaw in the winner

Y's evidence labels are hard to audit. One header line ("Cloudflare Workers docs, MapLibre style spec (Context7)") covers every "(verified)" tag, with no source per claim. One of those claims, that `fill-extrusion-height` accepts feature-state, could not be confirmed in my spot-check. That claim carries the SC-005 mitigation for hiding buildings inside the plot (FR-042), so it should cite the style-spec entry or be marked (unverified) with its fallback, "re-hide on drag end", named as the plan if Stage 7 shows it does not work. A minor second point: Y is 3 tokens over 1,300 on a raw `wc -w`, so trim it to be safe.
