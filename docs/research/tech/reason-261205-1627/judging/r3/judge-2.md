# Judge 2, round 3 (blind)

Inputs read: brief.md (including the Addendum), TECH_RESEARCH.md §1–§6, spec.md, constitution.md, Label-X/Y/Z.md. No other run files were opened.

## Scores

| Criterion | X | Y | Z |
|---|---|---|---|
| 1. Correctness (spec, constitution, current stack, geometry) | 8 | 9 | 5 |
| 2. Evidence & honesty | 8 | 8 | 8 |
| 3. Actionability (proofs, stage, kill → fallback, fit) | 8 | 9 | 8 |
| 4. Cost-fit | 9 | 9 | 8 |
| 5. Clarity, finished-section quality, length | 8 | 8 | 8 |
| **Total /50** | **41** | **43** | **37** |

Real-word counts (tokens containing a letter or digit): X 1,299, Y 1,298, Z 1,289. All are within 1,300, though only just.

## My own checks

- **Hand fixture recomputed (L-plot (0,0),(40,0),(40,20),(20,20),(20,40),(0,40)).** With 6 m on every edge, the inset is (6,6)…(34,34) minus (14,14)…(34,34), which gives 784 − 400 = **384 m²** (correct in all three). With 2 m on x = 20 and 6 m elsewhere, and square-ended per-edge bands: y 6–14 × x 6–34 = 224; y 14–26 × x 6–14 = 96; y 26–34 × x 6–18 = 96. Total **416 m²** (X and Y are correct). The point (17.5, 20.5) is √6.5 = 2.55 m from (20,20), so it must be excluded; (17, 30) is kept. Correct.
- **Z's strip method is lenient.** "A rectangle inside the edge, extended past both ends" on that L gives 224 + 32 + 16 + 168 = **440 m²**. It keeps (17.5, 20.5), so it is lenient at the reflex corner when offsets differ. Z also never tests an unequal-offset case: its only number is the equal-offset 384 m².
- **Y's "one-sided strips give 440 m²".** That figure holds only for one-sided strips that are *extended* past the edge ends. Plain one-sided strips, which is how Y's own attack sentence describes them, give **476 m²**: y 6–14: 224; y 14–20 × x 6–20: 84; y 20–34 × x 6–18: 168.
- **Height plane.** 2 × (6 + 30) = 72 m; 80 m square: 2 × (74 + 30) = 208 m. Correct in all three. All three use a signed distance and cut where h ≤ 0. Z is the most explicit: it cuts along d = −W and includes a hand fixture for it.
- **Spot checks.**
  1. The Cloudflare SPA fallback serves `/index.html` with `200 OK` for unmatched requests. Confirmed in the Cloudflare docs (Context7).
  2. In the MapLibre style spec (v8.json), `fill-extrusion-height` has expression parameters `["zoom","feature","feature-state"]`. X and Y's cited claim is correct; Z honestly marked it unverified.
  3. Clipper2 `EndType.Square`: "ends extend the offset amount while being squared off" (angusj.com). Y's quote is exact.

## Ranking

**Y > X > Z**

## Justification

X and Y share the same strong core. Both use a signed-distance plane with an h ≤ 0 cut. Both handle per-edge setbacks with square-ended open-path bands, which is never lenient at reflex corners, and back it with a correct 416 m² unequal-offset fixture plus excluded and kept test points. Both size the high-rise and low-rise classes separately to break the setback ↔ size loop. Both have kill criteria tied to named fallbacks, a byte budget and about 5 h of extra work.

Y wins over X because:
- It states the MR 33 trigger explicitly ("height ≥ 23 m **or** floor area ≥ 10,000 m²"). X leaves it implied by the low-rise complement.
- It adds a 2× frame-time margin (16.7 ms) for the Apple M4. That machine is probably faster than the Intel/AMD laptops SC-006 is really about, so without the margin X's 33.3 ms test is weak.
- It sets a cut order under time pressure ("cut from #6 upward, never #2").
- It flags `.geojson` compression and covers the Three.js state reset.

Z has the best height-plane treatment and the richest §7.4 table. But its setback fix is the lenient one-sided extended strip. That is exactly the false-Pass hole the other two close, and Z offers no unequal-offset fixture that would catch it. Its low-rise class is also defined only as "cap below 23 m", which drops the < 10,000 m² condition. These geometry gaps outweigh its strengths, because geometry is Principle III/IV territory.

## Winner's biggest remaining flaw (Y)

The sentence "One-sided strips give 440 m²" contradicts Y's own definition two sentences earlier, where one-sided strips are not extended past the edge ends. Plain one-sided strips give 476 m². 440 m² is the result for strips extended past both ends. A developer who encodes 440 as a "known-bad" test value would be confused.

Minor issues:
- `pixelRatio: 1` is marked (unverified) even though it is a documented Map option.
- Item 1 is rated Residual "Low" while the file's bytes are still unmeasured.

**Must fix before pasting? Yes, but it is a one-phrase edit.** Change the sentence to "One-sided strips extended past both ends give 440 m²", or delete it. The rest can be pasted as-is.
