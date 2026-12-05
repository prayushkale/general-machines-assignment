## 7. Adversarial verdict

Each attack: clause, fix, **early proof** (stage 6 = scaffold, 7 = build, 8 = browser checks), residual. **Kill criteria** (measured result → named fallback) are in §7.3. New library facts carry a [source] or **(unverified)**.

### 7.1 Geometry: where a false Pass can hide (Principles II–IV, SC-004)

**A. Height plane (§5 step 3; FR-014, SC-001).**
- Attack: `h = 2 × (d + W)` is one tilted plane only if `d` is a **signed** distance to the **infinite** frontage line, positive on the plot side. §5 never says which side; a sign slip flips the roof.
- Fix: reorder corners counter-clockwise (sign of the polygon's area), so the plot lies left of every edge. On concave plots `d` can go negative behind the frontage line: keep the sign (lower, stricter). Where `h ≤ 0`, cut with §5 step 5's half-plane cut (keep one side of a line).
- Proof (stage 6, failing test first): 6 m setback, W 30 m → **72 m** at the street-side line; 80 × 80 m square → 2 × (74 + 30) = **208 m** at the back line; same plot clockwise, moved, rotated → same heights.

**B. Different setbacks per edge (§5 step 2; FR-020).**
- Attack: `InflatePaths` on the whole polygon uses one distance, but low-rise plots need road offsets on the frontage and neighbour offsets elsewhere. A one-sided strip inside each edge is **lenient** at inside corners. Corners (0,0), (40,0), (40,20), (20,20), (20,40), (0,40); edge y = 20 needs 6 m, edge x = 20 needs 2 m. Point (17.5, 20.5) is 2.55 m from the 6 m edge's end, yet both strips keep it.
- Rule, simply: a point is buildable only if it is at least each edge's offset from **that edge itself** (the segment, not its extended line).
- Fix: for each edge, Clipper2 `InflatePaths` on the edge as an open two-point path, with its own offset and `EndType.Square` (a rectangle around the edge, extended past both ends by the offset) [angusj.com Clipper2 `EndType`]. Union them; subtract from the plot. The rectangle holds every point within the offset, so it is **never lenient**; at corners it is slightly strict (a square, not a quarter-circle).
- Proof (stage 7, hand-computed, checked by script): 6 m on every edge → **384 m²** (28 × 28 − 20 × 20, equal to `InflatePaths` miter); 2 m on x = 20, 6 m elsewhere → **416 m²** (224 + 96 + 96), (17.5, 20.5) excluded, (17, 30) kept. fast-check (random-input testing), ≥ 20 random plots: points sampled along the result's edges keep each edge's offset.

**C. Which envelope: MR 33 (6 m) or low-rise (FR-012/013/021).**
- Attack: a loop: the setback depends on building size, and size depends on the space the setback leaves. A low-rise envelope capped only by height lets a synthetic Ratchadamri slab, 6 floors × 3.2 m = 19.2 m at 1,800 m² a floor = 10,800 m², pass with low-rise offsets. It is extra-large, so it needs 6 m all round.
- Fix: choose the class first, then size. Each typology is generated twice: **high** (6 m envelope, only if FR-013's road tests pass) and **low** (low-rise offsets, height < 23 m **and** floor area < 10,000 m²); keep the one with more legal floor area (FR-030). The 3D view draws the envelope the **selected design** was checked against; the rules table already names the governing clause (FR-010). Ratchadamri default → 6 m.
- Proof (stage 7): the 19.2 m / 10,800 m² slab is checked against the 6 m inset. Property: every passing design ≥ 23 m or ≥ 10,000 m² lies inside the 6 m inset.

Residual for A–C: Low.

### 7.2 The five focus items

**1. First result ≤ 5 s (SC-007).** 812 BMA buildings in a 600 m circle (1.13 km², §3.6) ≈ 720/km² → ~7,600 (zone, 10.6 km²) to ~27,000 (widened box, 37.5 km²). One dense sample, so not a ceiling. Fix: **results first**: the default preset's rules and designs are pure maths, shown before the 3D bundle, site file or third-party hosts.

**2. ≥ 30 fps on integrated graphics (SC-006).** The only machine on hand is the dev laptop: **Apple M4, integrated GPU** (system_profiler, 2026-12-05), which meets SC-006's wording. No software stand-in: DevTools CPU throttling does not slow the GPU [developer.chrome.com, DevTools real-world-data blog]. Fix: opaque neighbours; only the envelope is see-through. Each run records the `chrome://gpu` renderer string, window size and `devicePixelRatio`. Borrow an Intel/AMD laptop if possible; otherwise the submission says: "30 fps verified on Apple M4 integrated graphics only; Intel/AMD not measured." Residual: Medium.

**3. Every change in ~0.1 s (SC-005).** A corner drag re-runs everything, including "Recommend one" (FR-037); §4.3's debounce (waiting for input to pause) adds delay. Fix: one update per animation frame. Hide in-plot buildings with **feature-state** (a per-building value styling reads): `fill-extrusion-height` supports it [MapLibre style spec, layers], so height 0 hides them. Budget: compute ≤ 50 ms + one frame ≤ 33 ms = 83 ms, inside 100 ms. Residual: Low.

**4. Plots outside the data area (FR-005/008/040).** Snapshot **all** of zone layer 8, loaded after the first result: FR-005 detects zones wherever data allows, and US6's ย.10 lies outside พ.5. Other zone or none → the spec's "This zone's rules aren't loaded; showing พ.5 rules as a what-if." No site data → its notice that the surrounding city could not load. Road width empty and required; station flag No (stricter). Proof (stage 8 e2e): Chiang Mai, another zone, §3.3's no-zone BTS point. Residual: Medium.

**5. Reviewers breaking it (SC-008, FR-054).** Trap: with `single-page-application`, an unmatched path returns `index.html` with `200 OK` [Cloudflare static-assets docs; scope for plain fetches unclear], so a bad data path looks like success. Fix: a **schema check** (rules each field must meet) on link, inputs and data files; proposed caps 3–100 corners, width 1–200 m. Bad link → the spec's "link could not be read" + default preset. Results and 3D fail separately; on `GPUInitializationError` (§3.1) or WebGL **context loss** (browser drops GPU memory), results stay. Residual: Low.

### 7.3 Proof plan ("extra" = beyond normal TDD and SC-008's required e2e)

| # | Proof (stage; extra hours, estimate) | Method | Kill criterion → fallback |
|---|---|---|---|
| 1 | Snapshot (6; 0.5) | Thai-VPN script: benchmark → พ.5, FAR 10, OSR 3; count, compressed bytes, sha256 | No answer in 30 min → credited KNS zones, OSM buildings. Site file > **2.5 MB** → first file covers ~600 m around presets, rest lazy |
| 2 | Geometry (6–7; 0) | §7.1 fixtures | Setback property red at day-1 end → largest offset on every edge |
| 3 | Cold load (6; 1.5) | Playwright, preview deploy, empty cache, proposed throttle 10 Mbit/s and 40 ms, 5 runs | Median > 5 s → bake default results into the HTML |
| 4 | Orbit (7; 1.5) | Visible Chrome, full site, 10 s orbit; **p95** frame time (95 % of frames faster) | p95 > 33.3 ms → `pixelRatio: 1` [maplibre-gl-js `map.ts`], then extrude within ~600 m only |
| 5 | Live (7; 0.5) | Vitest timing (normal); Playwright 50-step drag (extra) | Compute p95 > 50 ms → "Recommend one" on drag end, then a Web Worker (background thread). End-to-end > 100 ms → re-hide on drag end |
| 6 | Break suite (7–8; 1) | Edge-case e2e (normal); fuzzed links, forced `WEBGL_lose_context`, renamed data file (extra) | Each failure → `/bug` |

Byte budget: 10 Mbit/s = 1.25 MB/s, so 2.5 MB takes 2 s, leaving ~3 s for code, tiles and drawing. Extra work ≈ 5 h (estimate) of ~1.5 days left.

### 7.4 Other stack choices (Low residual)

- **Buildings:** `outFields` whitelist (§3.6); storeys 9998/0/null → "estimate" (FR-041).
- **Zones:** keep the Thai-IP snapshot; drop GitHub Actions (it targeted the dead `3d-cpd` server, §4.1).
- **MapLibre + Three.js, Cloudflare, TypeScript 6.0.3:** keep; the 3D pair is proven by #4 and stage 7 screenshots.

### 7.5 Amend (recommended, not applied)

1. **§5:** counter-clockwise corners, signed `d`, square-ended per-edge setbacks, two classes sized separately.
2. **§1, §3.3, §4.3:** results first, per-frame updates, kill criteria, city-wide layer 8, no GitHub Actions.
3. **Via `/revisit`:** messages for no WebGL2 and lost 3D; outside-Bangkok wording; FR-052 "road assumed straight".

**Verdict: GO with changes.** No swap: every attack has a cheap in-stack fix. Setback and envelope-class fixes are must-do (both could give a false Pass); 30 fps stays Medium until measured off-Apple.
