## 7. Adversarial verdict

Each attack: clause, fix, **early proof** (stages: 6 = Story 0, 7 = build, 8 = browser checks), residual. Performance **kill criteria** (measured result → named fallback) are in §7.3. New library facts carry a [source] or **(unverified)**.

### 7.1 Geometry must be right (Principles I–IV)

**Height plane (§5 step 3; FR-014, SC-001).**
- Attack: `h = 2 × (d + W)` is one tilted plane only if `d` is a **signed** distance to the **infinite** line through the frontage edge, positive on the plot side. §5 never says which side: a sign slip flips the roof; distance to the edge *segment* bends it.
- Fix:
  1. Reorder corners counter-clockwise (sign of the polygon's area), whatever the click order: the plot lies left of every edge.
  2. Frontage: the edge nearest a mapped road is suggested (FR-006), arrowed, changeable; no mapped road → user picks.
  3. Concave plots can reach past the frontage line (`d` < 0). Keep the sign: height there is lower, the stricter reading (Principle II). Where `d` ≤ −W, `h` ≤ 0: cut along `d = −W` with §5 step 5's half-plane cut (keep one side of a line). Notice: "road assumed straight" (add to FR-052). Nothing left → "This edge leaves no buildable height".
- Proof (Stage 6, failing test first), hand-computed: (a) SC-001: setback 6 m, W 30 m → **72 m** at the street-side setback line; (b) synthetic 80 × 80 m square: 72 m front, 2 × (74 + 30) = **208 m** at the back setback line; (c) same plot clockwise, moved, rotated → same heights; (d) an L crossing the frontage line, cut by hand. fast-check (random-input testing): `h` never falls moving away from the road, ≥ 0 at every vertex.
- Residual: Low.

**Different setbacks per edge (§5 step 2; FR-020, SC-002).**
- Attack: `InflatePaths` uses one distance for all edges; low-rise plots (SC-002's 8 m road) need the road offset (BMA ข้อ 50) on the frontage, neighbour offsets elsewhere. "6 m all round" applies only at ≥ 23 m or ≥ 10,000 m², which depends on the design: a loop.
- Fix: subtract one **strip** per edge (a rectangle inside the edge, as wide as its offset, extended past both ends by that offset) with Clipper2's boolean difference. Unbounded strips or half-planes would wrongly cut concave plots. Inside corners lose a small square: stricter. Break the loop: two envelopes, MR 33 (6 m) and low-rise (cap below 23 m), one per design class (FR-012).
- Proof (Stage 7): 40 × 40 m square minus a 20 × 20 m corner, 6 m all round → **384 m²** (28 × 28 − 20 × 20), matching `InflatePaths` with miter joins; an 8 m-road fixture by hand. fast-check, ≥ 20 random plots (SC-004): points sampled along result edges, not just vertices, keep each edge's offset.
- Residual: Low–Medium.

### 7.2 The five focus items

**1. First result ≤ 5 s (SC-007).** 812 BMA buildings in a 600 m circle (1.13 km², §3.6) ≈ 720 per km². Zone (10.6 km²) to widened box (37.5 km², §3.2) gives **~7,600–27,000 buildings** (§1 says ~14k); bytes unmeasured. Fix: **results first**: the default preset's rules and designs are pure maths, shown before 3D code (a later download), site file or third-party hosts. `.geojson` compression is (unverified): name data `.json`. Residual: Low once measured.

**2. ≥ 30 fps on integrated graphics (SC-006).** Up to ~27k **extrusions** (footprints pulled up into blocks) plus a see-through envelope. An Apple-silicon Mac likely outpaces typical Intel/AMD laptop graphics (unverified); GPU-less cloud machines don't count. Fix: opaque neighbours; the envelope is the only see-through mesh; antialiasing (edge smoothing) stays off, as it is opt-in via `canvasContextAttributes` [MapLibre CHANGELOG v5.0.0]. Residual: Medium until measured off-Apple.

**3. Every change in ~0.1 s (SC-005, Principle III).** A corner drag re-runs rules, two envelopes, three designs, "Recommend one" over all types (FR-037), and re-hides in-plot buildings (FR-042); §4.3's debounce (waiting for input to pause) adds delay on purpose. Fix: one update per animation frame. Hide with **feature-state** (a per-building flag styling reads), ids via `promoteId` [maplibre-gl-js `map.ts`]; a state change rewrites paint values without re-processing data [maplibre-gl-js `program_configuration.ts`]. Whether `fill-extrusion-height` reads it is (unverified); else a `filter` on drag end. Each frame tests only buildings near the plot. Residual: Low.

**4. Plots outside the data area (FR-005/006/008/040).** Snapshot **all** of zone layer 8, lazy-loaded (fetched only when needed), so SC-007 is untouched (KNS's city-wide copy: 1.4 MB, §3.3). Other zone, or none (outside Bangkok; §3.3's no-zone BTS point) → the spec's "พ.5 rules as a what-if" notice, override offered. "Surrounding city not loaded here"; width required; station flag No (stricter). Proof (Stage 8 e2e): Chiang Mai, another Bangkok zone, the BTS point. Residual: Medium (scope is พ.5).

**5. Reviewers breaking it (SC-008, FR-054).** Trap: with `single-page-application`, a missing file returns `index.html` with `200 OK` [Cloudflare docs, SPA routing], so a bad data path looks like success. Fix (one strong layer): a **schema check** (rules each field must meet) on link, inputs and data files; proposed link caps 3–100 finite corners, width 1–200 m. Bad link → "link could not be read" + default preset; bad data → "surrounding city could not load". Results and 3D fail separately. Catch `GPUInitializationError` (§3.1); on GPU **context loss** (browser drops GPU memory), "3D paused", re-add our layer on restore (unverified detail). Proof: plan #6. Residual: Low.

### 7.3 Proof plan (ranked, ~12 hours ≈ 1.5 days, one person)

| # | Proof (stage, hours) | Method | Kill criterion → fallback |
|---|---|---|---|
| 1 | Snapshot (6, 1 h) | Thai-VPN script: benchmark → พ.5, FAR 10, OSR 3 (Thai digits normalised); count, bytes, sha256 | No answer in 30 min → credited KNS zones, OSM-only buildings |
| 2 | Geometry (6–7, 3 h) | §7.1 fixtures | Height plane must pass. Setbacks red at day 1 end → largest offset everywhere (stricter) |
| 3 | Cold load (6, 2 h) | Playwright, preview deploy, empty cache, proposed throttle 10 Mbit/s, 40 ms, 5 runs | Median results > 5 s → bake default results into the HTML, defer map bundle. 3D > 5 s → presets' surroundings as a small first file |
| 4 | Orbit (7, 2 h) | Visible Chrome, full site, 10 s scripted orbit; **p95** frame time (95 % of frames faster) | p95 > 33 ms on Intel/AMD, or > 16.7 ms on the Mac (2× margin) → `pixelRatio: 1` [maplibre-gl-js `map.ts`], then extrude within ~600 m only |
| 5 | Live (7, 2 h) | Vitest compute timing; Playwright 50-step drag, input → drawn frame | Compute p95 > 50 ms → "Recommend one" on drag end, then Web Worker (background thread). End-to-end p95 > 100 ms → re-hide on drag end, showing "updating" |
| 6 | Break suite (7–8, 2 h) | Items 4–5: fuzzed links, one e2e per Edge Case, forced `WEBGL_lose_context`, blocked hosts, renamed file | Each failure → `/bug` |

#1 needs the user's VPN; #3–5 run on the first skeleton, while fallbacks are cheap.

### 7.4 Other stack choices

| Choice | Attack → fix | Proof | Residual |
|---|---|---|---|
| Three.js in custom layer | Shared GPU state: Three `resetState()` first (unverified for r187). Jitter at Mercator scale [MapLibre example "3D model with babylon.js", which reads `args.defaultProjectionData.mainMatrix`]: metres about a 64-bit plot origin. Envelope last, no depth writes | Stage 7 screenshots | Low |
| Building snapshot | OSM building centred in a BMA footprint → dropped. Storeys 9998/0/null → "estimate" (FR-041). `outFields` whitelist | Stage 6: whitelisted keys only | Low |
| Zones via Thai IP; Cloudflare | VPN dependency (plan #1); SPA trap (item 5) | Plans #1, #6 | Low |
| TypeScript 6.0.3 | Changed defaults may break the scaffold (unverified): set `strict`, `types`; else 5.x after 30 min | Stage 6 checks | Low |

### 7.5 Amend (recommended, not applied)

1. **§5:** counter-clockwise corners, signed `d`, `h` = 0 cut, edge strips, two envelopes.
2. **§3.2, §4.3:** building range; results first; per-frame updates; kill criteria.
3. **§1, §3.3:** lazy city-wide layer 8; drop GitHub Actions (it targeted the dead `3d-cpd` server).
4. **§3.1, §3.5:** matrix source; SPA trap; schema checks.
5. **Stage 3 `plan.md`:** throttle, test machines, whether SC-007 "results" include 3D; FR-052 notice via `/revisit`.

**Verdict: GO with changes.** No swap: every attack has a cheap in-stack fix. Geometry fixes are must-do; 30 fps and outside-area coverage stay Medium until measured.
