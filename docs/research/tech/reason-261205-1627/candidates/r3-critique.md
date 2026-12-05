# Critique of r3-A (round 3)

Scores (1–10): **correctness 4 · evidence 6 · actionability 7 · cost-fit 5 · clarity 5**

Lookups (4 of 5): MapLibre style spec (Context7); DevTools GPU throttling, Clipper2 `EndType` (web search). Strip geometry checked numerically in a local Python script.

## W1. Per-edge strips are too lenient at an inside corner when offsets differ (Principle II, SC-004)

The claim "inside corners lose a small square: stricter" holds only for equal offsets.

Worked example: the candidate's own L (40 × 40 m minus top-right 20 × 20 m, counter-clockwise), reflex corner (20, 20). Edge e3 (y = 20) needs 6 m; edge e4 (x = 20) needs 2 m.
- e3's strip: x 14–46, y 14–20. It stays "inside the edge", so never crosses y = 20.
- e4's strip: x 18–20, y 18–42.
- Point (17.5, 20.5) is kept by both. Its distance to e3 (via e3's end point, the corner) is √(2.5² + 0.5²) = **2.55 m**, against a required **6 m**.
- Kept-but-too-close region: x 14–18 above y = 20, area ∫₂⁶ √(36 − u²) du = **16.5 m²** per such corner (a grid check gives the same).
- Facing both edges, a 6 × 6 square is removed where a quarter-circle suffices: 36 − 9π = **7.7 m²** too strict.

So the method is lenient and strict at once, not "stricter". Convex corners are fine: past an edge's end, the far side of its line is outside the plot, and any point within *o* of the corner lies in the extended strip. The equal-offset 384 m² fixture is correct (784 − 400), which is why it cannot catch this. The fast-check property never says whether "offset" means distance to the edge **segment** or its infinite **line**; under the segment reading the method itself fails.

**Superior:** define distance as straight-line distance to each edge segment (strictest reading). Subtract a two-sided zone around each edge: Clipper2 open-path inflate with `EndType.Round` (exact) or `EndType.Square` (always at least as strict). Both end types exist [angusj.com `EndType`]; that Round gives round caps is from a wrapper's docs (unverified). Add an unequal-offset L fixture asserting (17.5, 20.5) is excluded.

## W2. The low-rise envelope lets "extra-large but low" designs skip the 6 m setback (FR-012/013/020, SC-004)

"Two envelopes, MR 33 (6 m) and low-rise (cap below 23 m)" caps height only. MR 33 applies at **≥ 23 m OR ≥ 10,000 m²** (FR-012).

Example: Ratchadamri (6,400 m², 30 m road). A 6-floor slab at 3.2 m is 19.2 m tall; at ~1,800 m² a floor it totals 10,800 m². It is extra-large and needs 6 m all round, but the low-rise envelope accepts it with smaller ordinance offsets: a false Pass.

For a beginner the text never says what "the loop" is (the setback depends on the building's size; the size depends on the space the setback leaves). FR-021 draws one envelope; which one is not stated.

**Superior:** use the 6 m envelope if height ≥ 23 m **or** floor area ≥ 10,000 m². Size low-rise designs below **both** limits (on roads under 10 m, SC-002 caps them anyway). Draw the selected design's envelope. Test: the 10,800 m² / 19.2 m fixture must be checked against the 6 m inset. Property over 20+ random plots: every passing design ≥ 10,000 m² lies inside the 6 m inset.

## W3. The 30 fps proof has no named machine and an invented 2× factor (SC-006)

- An Apple-silicon MacBook **is** a laptop with integrated graphics, so it meets SC-006's wording. The candidate neither claims nor rejects this. It treats Intel/AMD as the real target but names no machine, so the "p95 > 33 ms on Intel/AMD" kill can never fire.
- "> 16.7 ms on the Mac (2× margin)" has no source or derivation.
- No software stand-in exists. DevTools CPU throttling does not touch Chrome's separate GPU process [developer.chrome.com, "More accurate DevTools performance debugging using real-world data"].

**Superior:** name the machine and record its GPU string (`chrome://gpu`); 20 minutes on a borrowed Intel/AMD laptop is enough. If none is available, say so in the submission notes: "30 fps verified on Apple M-series integrated graphics only; Intel/AMD not measured". Drop the 2× number, or label it a guess.

## W4. One fact left unverified, one count from a single dense sample (Fact rules)

- The candidate marks "whether `fill-extrusion-height` reads [feature-state]" as (unverified) and plans a `filter` fallback. The style spec says it "supports feature-state … expressions" [maplibre-style-spec, layers]. Feature-state height 0 hides in-plot buildings (FR-042); the fallback is wasted work.
- 7,600–27,000 buildings: the arithmetic is right (720/km² × 10.6 and × 37.5 km², where (5.7 + 1) × (4.6 + 1) = 37.5). But 720/km² comes from one 600 m circle in the hotel and mall district. Shophouse rows may be far denser (unverified), so 27k is not an upper bound.
- "§1 says ~14k" is wrong: §1 has no count. 14k is in §3.2's superseded OSM row and §4.3.
- Snapshot proof #1 measures bytes but has no byte kill criterion.

**Superior:** derive a byte budget from the chosen throttle. 10 Mbit/s is 1.25 MB/s, so ~2.5 MB compressed fits a 2 s slice of the 5 s budget. Fail #1 above that, and then extrude only around the presets.

## W5. Proof cost is not tied to the build budget (brief: cheap, ~1.5 days left)

- The proofs sum to 12 h (1 + 3 + 2 + 2 + 2 + 2), labelled "≈ 1.5 days": the brief's whole remaining build.
- The 3 h of geometry fixtures are ordinary TDD (Principle IV), not extra cost.
- The compute kill of p95 > 50 ms is an unexplained half of SC-005's 100 ms.

**Superior:** count only the extra hours (~6–7 h: snapshot, cold load, orbit, break suite). State the split, e.g. compute ≤ 50 ms plus one frame ≤ 33 ms, within 100 ms.

## W6. New messages drift from the spec (SC-008, Constitution V)

- "Surrounding city not loaded here", "3D paused" and "This edge leaves no buildable height" are not the spec's messages; the spec says "the surrounding city could not load". SC-008 checks **stated** messages, so the e2e run fails or the spec drifts silently.
- Outside Bangkok, "This zone's rules aren't loaded" is spec-literal but misleading.
- The city-wide layer-8 snapshot only serves naming the other zone; "พ.5 or not" needs only พ.5 polygons.

**Superior:** reuse the spec wording exactly. List each new message as "amend via `/revisit`" (Edge Cases / FR-052). Justify the city-wide layer against FR-005, or drop it.

## W7. Hard for a beginner to read, with no room left to fix it

- 1,289 real words, 11 under the cap. Any fix must cut elsewhere.
- §7.4 is dense and undefined: "jitter at Mercator scale", "64-bit plot origin", "no depth writes", "`resetState()`" (unverified for r187), "SPA trap", "miter joins".

**Superior:** cut §7.4 to one line per low-risk item. Spend the saved words on W1 and W2, the only items that can produce a false Pass.
