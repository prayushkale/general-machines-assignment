# Critique of r2-A

Lookups: 3 of 5.

## W1. Height plane: "signed d, no clamp" fails for d < −W and cannot catch a sign error
- **Candidate:** "negative `d` gives a lower, stricter height (Principle II) and keeps one plane."
- **Failure:** wherever `d` < −W, `h = 2(d + W)` is zero or negative. The roof drops below ground and the walls turn inside out. Every design then fails the `top ≤ h` check with no reason given, which breaks FR-054.
- **Not a legal reading:** FR-014 measures to "the far side of the frontage road". With the candidate's own straight-road assumption, plot land at −W < d < 0 lies inside the road reserve: a contradiction, not a stricter reading.
- **No sign rule:** "Signed" needs a rule for which side is inside the plot. The candidate gives none, and the corner order the user draws in is arbitrary.
- **Weak test:** "roof = formula at sampled points" checks the code against the same formula it implements, so a flipped sign still passes.
- **Superior:**
  - Treat any inset vertex with d < 0 as an input problem. Show "plot extends past the frontage line; pick another edge", or mark it **To settle**.
  - If clamping is kept, cut at d = −W with the §5 step 5 half-plane cut, and drop the word "exact one plane".
  - Add two tests. Reversing the benchmark's corner order must still give 72 m. A property test checks that `h` rises with distance from the road and is ≥ 0 at every inset vertex.

## W2. Missed: one Clipper2 inset cannot set different setbacks per edge
- **Requirement:** FR-020 says "otherwise the Bangkok road **and neighbour** offsets".
- **Gap:** §3.4/§5 step 2 use a single `InflatePaths` delta, which moves every edge by the same distance. Road-side and neighbour-side offsets differ.
- **Where it bites:** SC-002's 8 m road case (low-rise) takes exactly this path.
- **Loop:** whether the 6 m setback applies depends on high-rise status (≥ 23 m), and that depends on the envelope.
- The candidate rates §5 "Low" after checking only the height plane.
- **Superior:**
  - Move each edge line inward by its own offset and intersect the resulting half-planes with a Clipper2 boolean.
  - Build a high-rise and a low-rise envelope, and let each design use the one for its class.
  - Add an 8 m-road test next to the 72 m test.

## W3. FR-042 hiding: "(verified)" has no source, and the costly part is ignored
- **Support:** secondary MapLibre docs list `feature-state` as a parameter for `fill-extrusion-height`, minimum 0 ([maplibre-react-native docs](https://maplibre.org/maplibre-react-native/docs/components/layers/fill-extrusion-layer)). Context7 confirms `promoteId` works for GeoJSON sources. The candidate cites no source for either.
- **Real cost:** finding, every frame, which of "~27k" buildings lie inside a moving plot. No spatial index is named.
- **Undefined:** "inside" is never defined (footprint centre, or any overlap).
- **Superior:**
  - When the plot is placed, shortlist the buildings in its bounding box plus a margin. That is hundreds of buildings (812 lie in the 600 m circle).
  - Each frame, test only the shortlist's footprint centres against the plot, and time it in Vitest.
  - Record "centre inside outline" as the FR-052 site-cleared assumption.
  - Drag fallback: hide everything in the bounding box, and refine when the drag ends.

## W4. Proof plan does not fit 1.5 days, and two kill criteria are misaligned
- **SC-007 (first result in ≤ 5 s):**
  - The fix shows results before the site file arrives, yet the fallback still shrinks the site file. After that fix, a slow result comes from the app bundle, fonts or basemap style.
  - The fallback should be: put the default preset's precomputed results in the HTML and defer the map bundle.
  - Reading "results" as numbers only, with no 3D, is an unratified interpretation. Send it to Stage 3.
- **SC-006 (≥ 30 fps orbit):**
  - "the integrated-graphics laptop named in `plan.md`" is never named. The user works on a Mac, so "Medium until measured" may never close.
  - A median of 30 fps passes even if half the frames are slow, which does not meet "stays smooth". Use a low percentile.
- **SC-005 (~0.1 s updates):** "input-to-frame … p95" has no method. Specify a `performance.mark` on input and another after the next map `render` event, run N drags, and assert p95.
- **Load:**
  - 14 Edge Case e2e tests, 3 outside-area plots, fuzzing, context loss, blocked hosts, orbit and throttled load, unranked.
  - Superior: rank three must-run proofs, name a proxy device with a safety margin, and make the rest best-effort.

## W5. Data-volume derivation uses the wrong area
- **Wrong area:** "6.7 × 5.6 km ≈ 37.5 km²" is the widened **bounding box**. The zone itself is only 10.6 km² across 7 polygons, about 40 % of its 26.2 km² box (§3.2). The zone plus a 500 m band is likely much smaller than 37.5 km², so "~27k" is inflated by an unknown factor.
- **One sample:** one mall-district sample can bias density either way; OSM gap-fill adds more.
- **Measurement skipped:** "size unmeasured", yet the 812-building probe already gives bytes per building.
- **Layer 8:** no size estimate; KNS's 1.4 MB copy lacks the official FAR/OSR/setback/law fields.
- **Superior:** the Stage 6 snapshot script prints the buffered-union area, building count and compressed bytes, and gates them against SC-007.

## W6. Break attempts still missed
- **Two zones:** a plot spanning two zones. FR-005 does not say which point decides. Superior: use the zone with the largest share, show a notice, allow override.
- **Gaps in the zone layer:** an omitted no-zone area inside the พ.5 extent gets only a "recheck".
- **Share link:** "with caps" gives no numbers. Superior: cap the corner count and URL length, check latitude against the map projection's limit (unverified value), and require width in whole metres within a range (FR-007).
- **GPU context loss:** it is forced in a test but no recovery is specified. Whether MapLibre re-runs the custom layer's `onAdd` after restore is (unverified). Superior: show "3D paused, reload 3D" and rebuild the map from stored state, keeping the camera.
- **Browser zoom:** changes `devicePixelRatio`, undoing the "pixel ratio 1" fallback (unverified).
- **Keyboard-only:** drawing, dragging and frontage picking have no keyboard path.

## W7. Data honesty
- **Wrong merge direction:** "Drop OSM buildings centred in a BMA footprint" keeps a BMA building demolished after 2019 and drops its newer OSM replacement.
- **Estimates counted as measured:** storeys × assumed floor height is an estimate. Counting it as "measured" for FR-041 over-claims (Principle II).
- **Superior:** a three-way counter (measured / storeys / estimated); flag source conflicts.

## W8. Evidence hygiene and limits
- **No per-claim sources:** one blanket line backs every "(verified)" tag.
- **Checkable but left open:** `.geojson` compression. Cloudflare lists `application/geo+json` as compressible ([CF compression](https://developers.cloudflare.com/speed/optimization/content/brotli/content-compression/)). The type Workers assigns `.geojson` is (unverified); serve `.json`.
- **Length:** `wc -w` gives 1,303 words, at or over the 1,300-word cap.
- **Jargon:** "SPA", "depth-write", "model matrix", "earcut" are unexplained.

## Scores
Correctness 5 · Evidence 4 · Actionability 6 · Cost-fit 5 · Clarity 6
