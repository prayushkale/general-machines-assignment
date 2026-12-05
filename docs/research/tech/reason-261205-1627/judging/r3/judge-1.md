# Judge 1: round 3 (blind)

Inputs read: brief.md (including the Addendum), TECH_RESEARCH.md §1–§6, spec.md, constitution.md, Label-X/Y/Z.md. No other run files were opened.

## Independent checks

- **L-plot setback fixture** (corners (0,0), (40,0), (40,20), (20,20), (20,40), (0,40); 6 m offset on every edge except 2 m on x = 20). I checked this with an 800 × 800 grid (scratchpad script):
  - 6 m on every edge: **384 m²**. The hand formula 28 × 28 − 20 × 20 gives the same.
  - Square-ended strip per edge: **416.0 m²**. X and Y are correct.
  - Exact distance to each edge segment: 431.2 m². So the square-ended method is stricter than the exact rule and never more lenient. This holds for X, Y and Z.
  - One-sided strips (no extension past the edge ends): **476 m²**. Y says "440 m²", which is **wrong**.
  - (17.5, 20.5) is excluded and (17, 30) is kept. Both are confirmed.
- **Height plane:** 6 m + 30 m gives 72 m. On the 80 × 80 m square, 2 × (74 + 30) = **208 m**. Confirmed for all three.
- **Density estimate:** 812 buildings / 1.131 km² ≈ 718 per km². The 10.6 km² zone gives about 7,600 buildings. The widened box (5.7 + 1) × (4.6 + 1) = 37.5 km² gives about 27,000. Confirmed.
- **Dev machine:** `system_profiler` reports a MacBook Air with an Apple M4 integrated GPU. This confirms the X and Y claim.
- **Context7 spot checks (3):**
  1. MapLibre style spec: `fill-extrusion-height` "Supports feature-state". X and Y cite this correctly. Z marked it (unverified), which is honest but wrong-footed.
  2. Cloudflare SPA mode serves `/index.html` with `200 OK` for unmatched paths. All three are correct.
  3. MapLibre `MapOptions.pixelRatio` exists and defaults to `devicePixelRatio`. X and Z cite `map.ts` correctly. Y marked it (unverified). The examples set `canvasContextAttributes: {antialias: true}` explicitly, which fits Z's "antialias is opt-in". The babylon example does read `args.defaultProjectionData.mainMatrix` (Z).
- **Word count** (tokens that contain a letter or digit): X 1,299, Y 1,298, Z 1,289. All are within 1,300.

## Scores

| Criterion | X | Y | Z |
|---|---|---|---|
| 1. Correctness: spec, constitution, current stack (setbacks, MR 33 OR test, signed plane) | 9 | 8 | 7 |
| 2. Evidence and honesty | 9 | 8 | 8 |
| 3. Actionability: proofs with method and stage, numeric kill criteria, plan fit | 9 | 9 | 7 |
| 4. Cost-fit | 9 | 9 | 7 |
| 5. Beginner clarity, finished-document quality, ≤ 1,300 words | 8 | 8 | 7 |
| **Total /50** | **44** | **42** | **36** |

## Ranking

**X > Y > Z**

## Justification

X and Y share the same strong core:
- a signed distance to the infinite frontage line, with counter-clockwise ordering and an `h ≤ 0` cut;
- square-ended setback strips per edge, which are never lenient at inside corners, with a correct unequal-offset fixture (416 m²) that I recomputed;
- a "class first" split in which the low-rise class requires height < 23 m **and** floor area < 10,000 m², which closes the 19.2 m / 10,800 m² false Pass;
- a numeric kill-criteria table with about 5 extra hours of proofs.

X wins because every number and library fact in it checks out.

Y adds useful extras: a 2× frame-time margin on the M4, a cut order for when time runs short, and a `resetState` note. But it states a wrong hand-computed comparison ("one-sided strips give 440 m²"; the true figure is 476 m²) in the very section meant to be pasted as test fixtures. It also marks two facts that can be checked (`pixelRatio`, implicitly feature-state hiding) as less certain than they are.

Z has the most precise height-plane treatment (`d ≤ −W` cut, the warning that segment distance bends the plane, an L-plot that crosses the frontage line) and the sharpest note on Three.js and the matrix. But it loses on four points:
- It gives no unequal-offset fixture.
- Its low-rise envelope says only "cap below 23 m". It omits the < 10,000 m² floor-area condition that the MR 33 OR test needs.
- Its proof plan is about 12 hours, which is most of the roughly 1.5 days left, so it fits the build poorly.
- It is denser for a beginner.

## Winner's biggest remaining flaw (X)

X gives Attacks 1 and 6 from the brief (the MapLibre + Three.js custom layer, and the TypeScript 6.0.3 pin) only a one-line "keep" in §7.4. It does not cover the required fields: attack, why it matters, mitigation, early proof and residual risk. In particular it misses three integration risks:
- shared GL state: Three.js `resetState()`;
- Mercator-scale jitter: place meshes in metres about a plot origin;
- §3.1 naming the render argument `modelViewProjectionMatrix`, while current v5/v6 examples read `args.defaultProjectionData.mainMatrix`.

Minor gaps:
- 7.2 item 1 (SC-007) has no explicit residual line.
- "behind the frontage line" in 7.1A is ambiguous about which side is meant.

**Must it be fixed before pasting?** No, it does not block. The section reads as finished, and no stated fact is wrong. It is strongly recommended to replace the §7.4 MapLibre/Three/TS bullet with one sentence covering `resetState()`, the plot-origin metres and the matrix-name amendment to §3.1. Trim elsewhere to stay within 1,300 words.
