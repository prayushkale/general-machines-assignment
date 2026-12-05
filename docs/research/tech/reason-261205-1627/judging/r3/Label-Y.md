## 7. Adversarial verdict

Each attack: clause, fix, **early proof** (stage 6 = scaffold, 7 = build, 8 = browser checks), residual. **Kill criteria** (measured result → named fallback) are in §7.3. New library facts carry a [source] or **(unverified)**.

### 7.1 Geometry: where a false Pass can hide (Principles II–IV, SC-004)

**A. Height plane (§5 step 3; FR-014, SC-001).**
- Attack: `h = 2 × (d + W)` is one tilted plane only if `d` is a **signed** distance to the **infinite** frontage line, positive on the plot side. §5 never says which side; a sign slip flips the roof.
- Fix: reorder corners counter-clockwise (sign of the polygon's area), so the plot lies left of every edge. Concave plots can reach past the frontage line (`d` < 0): keep the sign (lower, stricter). Where `h ≤ 0`, cut with §5 step 5's half-plane cut (keep one side of a line).
- Proof (stage 6, failing test first): 6 m setback, W 30 m → **72 m** at the street-side setback line; 80 × 80 m square → 2 × (74 + 30) = **208 m** at the back line; same plot clockwise, moved, rotated → same heights. fast-check (random-input testing): `h` never falls moving away from the road.

**B. Different setbacks per edge (§5 step 2; FR-020).**
- Attack: `InflatePaths` on the whole polygon uses one distance, but low-rise plots need the road offset on the frontage and neighbour offsets elsewhere. A one-sided strip inside each edge is **lenient** at inside corners. L-plot (0,0), (40,0), (40,20), (20,20), (20,40), (0,40); edge y = 20 needs 6 m, edge x = 20 needs 2 m: point (17.5, 20.5) is 2.55 m from the 6 m edge's end, yet both strips keep it.
- Rule: a point is buildable only if it is at least each edge's offset from **that edge segment**; where rule sets differ, the larger offset wins.
- Fix: per edge, Clipper2 `InflatePaths` on the edge as an open path with its own offset and `EndType.Square` (ends "extend the offset amount while being squared off" [angusj.com, Clipper2 `EndType`]). Union; subtract from the plot. Each rectangle holds every point within its offset: **never lenient**, slightly strict at corners.
- Proof (stage 7, hand-computed): 6 m everywhere → **384 m²** (28 × 28 − 20 × 20); 2 m on x = 20 → **416 m²** (224 + 96 + 96), (17.5, 20.5) excluded, (17, 30) kept. One-sided strips give 440 m². fast-check, ≥ 20 random plots: points sampled along result edges keep every edge's offset.

**C. Which envelope: MR 33 (6 m) or low-rise (FR-012/013).**
- Attack: setback depends on size, size on the space left. A height-capped low-rise envelope lets a Ratchadamri slab of 6 floors × 3.2 m = 19.2 m at 1,800 m² a floor = **10,800 m²** pass with low-rise offsets, though it is extra-large.
- Fix: class first, then size. Each typology is generated twice: **high** (6 m envelope, used when height ≥ 23 m **or** floor area ≥ 10,000 m², only if FR-013's road tests pass) and **low** (height < 23 m **and** floor area < 10,000 m²); keep the one with more legal floor area (FR-030). 3D draws the envelope the selected design was checked against.
- Proof (stage 7): the 10,800 m² slab is checked against the 6 m inset; every passing design ≥ 23 m or ≥ 10,000 m² lies inside it.

Residual A–C: Low.

### 7.2 The five focus items

**1. First result ≤ 5 s (SC-007).** 812 BMA buildings in a 600 m circle (1.13 km², §3.6) ≈ 720/km² → ~7,600 (zone, 10.6 km²) to ~27,000 (box widened by 500 m, 37.5 km²); one dense sample, bytes unmeasured. Fix: **results first**: the default preset's rules and designs are pure maths, shown before the 3D bundle, site file or third-party hosts. `.geojson` compression is (unverified): name data `.json`; plan #3 checks `content-encoding`. Residual: Low.

**2. ≥ 30 fps on integrated graphics (SC-006).** Up to ~27k **extrusions** (footprints pulled up into blocks). Only machine on hand: MacBook Air, **Apple M4, integrated GPU** (system_profiler, 2026-12-05). It meets SC-006's wording but likely outpaces Intel/AMD laptop graphics (unverified). Fix: only the envelope is see-through. Runs log the `chrome://gpu` renderer and `devicePixelRatio`. Borrow an Intel/AMD laptop; else the submission says "30 fps verified on Apple M4 integrated graphics only; Intel/AMD not measured." Residual: Medium.

**3. Every change in ~0.1 s (SC-005, Principle III).** A corner drag re-runs everything, including "Recommend one" (FR-037) and in-plot hiding (FR-042); §4.3's debounce (waiting for input to pause) adds delay. Fix: one update per animation frame. Hide with **feature-state** (a per-building value styling reads), ids via `promoteId` [maplibre-gl-js `setFeatureState` docs]; `fill-extrusion-height` supports feature-state [MapLibre style spec, layers], so height 0 hides. Budget: compute ≤ 50 ms + frame ≤ 33 ms = 83 ms. Residual: Low.

**4. Plots outside the data area (FR-005/006/008/040).** Snapshot **all** of zone layer 8, loaded after the first result (KNS's city-wide copy: 1.4 MB, §3.3). Other zone or none → "This zone's rules aren't loaded; showing พ.5 rules as a what-if." with override. No site data → plain ground, notice that the surrounding city could not load. No mapped road → user picks the edge; width empty and required. Station flag No (stricter). Proof (stage 7–8 e2e): Chiang Mai, another zone, the no-zone BTS point (§3.3). Residual: Medium.

**5. Reviewers breaking it (SC-008, FR-054).** Trap: with `single-page-application` and no Worker script, an unmatched path returns `/index.html` with `200 OK` [Cloudflare docs, SPA routing], so a bad data path looks like success. Fix: a **schema check** (rules each field must meet) on link, inputs and data; proposed caps 3–100 corners, width 1–200 m. Bad link → link could not be read, default preset. Crossing edges → "Plot edges cross; drag a corner to fix", last result marked out of date. If 3D fails (`GPUInitializationError`, §3.1, or WebGL **context loss**: the browser drops GPU memory), results stay. Residual: Low.

### 7.3 Proof plan ("extra" = beyond normal TDD and SC-008's e2e)

| # | Proof (stage; extra hours, estimate) | Method | Kill criterion → fallback |
|---|---|---|---|
| 1 | Snapshot (6; 0.5) | User's Thai-VPN script: benchmark → พ.5, FAR 10, OSR 3; count, compressed bytes, sha256 | No answer in 30 min → credited KNS zones, OSM buildings. Site file > **2.5 MB** → first file ~600 m around presets, rest lazy |
| 2 | Geometry (6–7; 0) | §7.1 fixtures | Setback property red at day-1 end → largest offset on every edge |
| 3 | Cold load (6; 1.5) | Playwright, user-confirmed preview deploy, empty cache, proposed 10 Mbit/s and 40 ms, 5 runs | Median to results > **5 s** → bake default results into the HTML |
| 4 | Orbit (7; 1.5) | Visible Chrome, full site, 10 s orbit; **p95** frame time (95 % of frames faster) | p95 > **33.3 ms**, or > **16.7 ms** on the M4 (2× margin) → `pixelRatio: 1` (unverified), then extrude within ~600 m only |
| 5 | Live (7; 0.5) | Vitest timing; Playwright 50-step drag, input → drawn frame | Compute p95 > **50 ms** → "Recommend one" on drag end, then a Web Worker (background thread). End-to-end p95 > **100 ms** → re-hide on drag end |
| 6 | Break suite (7–8; 1) | Edge-case e2e; fuzzed links, forced `WEBGL_lose_context`, renamed data file | Each failure → `/bug` |

10 Mbit/s = 1.25 MB/s: 2.5 MB takes 2 s, leaving ~3 s for code, tiles, drawing. Extra ≈ 5 h of ~1.5 days left. If short, cut from #6 upward, never #2.

### 7.4 Other stack choices (Low residual)

- **Three.js custom layer:** `resetState()` before drawing (unverified for r187); meshes in metres about a plot origin. Proof: stage 7 screenshots.
- **Buildings:** `outFields` whitelist (§3.6); storeys 9998/0/null → "estimate" (FR-041).
- **Zones:** keep the Thai-IP snapshot; drop GitHub Actions (its target server is dead, §4.1).
- **Cloudflare, TypeScript 6.0.3:** keep; stage 6 typecheck and lint prove the pin.

### 7.5 Amend (recommended, not applied)

1. **§5:** counter-clockwise corners, signed `d`, `h ≤ 0` cut, square-ended per-edge setbacks, two classes.
2. **§1, §3.3, §4.3:** results first, per-frame updates, kill criteria, city-wide zones, no GitHub Actions.
3. **Via `/revisit`:** messages for no WebGL2 and lost 3D; outside-Bangkok wording; FR-052 "road assumed straight".

**Verdict: GO with changes.** No swap: every fix is cheap and in-stack. Setback and envelope-class fixes are must-do (both could give a false Pass); 30 fps stays Medium until measured off-Apple.
