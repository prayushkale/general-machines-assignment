# Judge 3 (round 3, blind)

Inputs read: brief.md (including the Addendum), TECH_RESEARCH.md §1–§6, spec.md, constitution.md, Label-X/Y/Z.md. No other run files were opened.

## Independent checks

- **Hand fixture, recomputed with shapely** (scratch script). The L-plot is (0,0), (40,0), (40,20), (20,20), (20,40), (0,40), with an area of 1,200 m².
  - 6 m on every edge, miter inset: **384 m²**. X, Y and Z all give 384. Correct.
  - 2 m on edge x = 20 and 6 m elsewhere, using square-ended per-edge rectangles: **416 m²**. (17.5, 20.5) is excluded and (17, 30) is kept. X and Y are correct.
  - The exact round-ended result is 431.3 m², so square ends are stricter. This confirms "never lenient, slightly strict".
  - One-sided strips give **476 m²** and keep (17.5, 20.5). **Y says "One-sided strips give 440 m²". That number is wrong.**
- **Spot-checks with Context7** (3 lookups):
  1. The MapLibre style spec says `fill-extrusion-height` "Supports feature-state". Confirmed. X and Y cite it. Z marks it (unverified), which is honest but leaves the fact unconfirmed.
  2. Cloudflare's `single-page-application` mode returns `/index.html` with `200 OK` for an unmatched request. Confirmed. With a Worker script, non-navigation requests go to the Worker instead. Y's "no Worker script" wording is the most precise of the three.
  3. Feature-state changes rewrite the paint arrays directly (`program_configuration.ts`). Confirmed. Z cites this correctly.
- **MR 33 trigger (height ≥ 23 m OR floor area ≥ 10,000 m²).**
  - X and Y define the low class as height < 23 m **and** floor area < 10,000 m². This closes the 10,800 m² false Pass.
  - Z's attack states the OR correctly. But Z's fix defines the low-rise envelope only as "cap below 23 m" and drops the floor-area condition, so its fix still leaves that false Pass open.
- **Signed-distance height plane and the h ≤ 0 cut.** All three handle it. Z is the most explicit: it cuts at `d = −W`, shows "no buildable height", and has a hand-cut L test.
- **Real word counts** (tokens with letters or digits): X 1,299, Y 1,298, Z 1,288. All are within the 1,300-word limit.

## Scores

| Criterion | X | Y | Z |
|---|---|---|---|
| 1. Correctness vs spec, constitution and current stack | 9 | 8 | 7 |
| 2. Evidence & honesty | 8 | 7 | 8 |
| 3. Actionability | 8 | 9 | 7 |
| 4. Cost-fit | 9 | 9 | 6 |
| 5. Clarity / finished-document quality | 8 | 8 | 7 |
| **Total /50** | **42** | **41** | **35** |

## Ranking

**X > Y > Z**

## Justification

X and Y share the same strong structure and fixes:
- signed distance with the `h ≤ 0` cut
- square-ended per-edge setbacks, with a correct unequal-offset reflex-corner fixture (416 m²)
- a two-class split that encodes the MR 33 OR correctly
- results shown before the 3D view, per-frame updates, schema checks, and the SPA-200 trap
- a 6-row proof table with numeric kill criteria, each tied to a named fallback, costing about 5 extra hours, which fits the ~1.5 days left

**Y has the more complete supporting detail:**
- a 2× frame-time margin on the Apple M4
- `promoteId`
- the Three.js `resetState` line
- a TypeScript proof
- a cut order that says "never cut #2"
- the precise Worker-script wording

But Y states a "hand-computed" number that is false: one-sided strips give 476 m², not 440 m². This sits in the geometry block the brief cares most about, and it breaks the hard rule against inventing numbers. So X, which has no factual error I could find, edges ahead.

**Z** has the best height-plane treatment and the richest §7.4 table. It falls behind for three reasons:
- Its low-rise envelope omits the < 10,000 m² condition, which reopens the false-Pass loophole that its own attack names.
- It gives no numeric unequal-offset fixture, only an unspecified "8 m-road fixture by hand".
- Its proof plan is "~12 hours ≈ 1.5 days", which uses up the whole remaining build.

## Winner's biggest remaining flaw (X)

§7.4 waves through three of the six attacked choices in one line: the MapLibre + Three.js custom layer, Cloudflare, and the TypeScript 6.0.3 pin. None of them gets the attack, proof and residual structure the brief requires. X also omits the real custom-layer risks:
- Three's GL state must be reset each frame.
- Large Mercator coordinates cause jitter, so meshes need a metre-scale local origin.

Two smaller gaps:
- Orbit kill criterion #4 uses p95 > 33.3 ms even on the M4, which is probably faster than typical Intel/AMD graphics. That makes "pass on Apple" weak evidence.
- Feature-state hiding needs feature ids (`promoteId`), and X never says so.

**Must fix before pasting?** No, it is not blocking: nothing in X is wrong. It is strongly recommended as a one-line patch, borrowing Y's Three.js line and its "> 16.7 ms on the M4 (2× margin)" criterion. If Y were chosen instead, the 440 m² figure **must** be corrected to 476 m² or deleted before pasting.
