## 7. Adversarial verdict

Attacks on §1/§3.6: clause at risk, cheap fix, **early proof** (settling test; stages 6 = Story 0, 7 = build, 8 = browser checks), residual risk. New library facts carry a [source]; others are **(unverified)**.

### 7.1 Geometry: must be right (Principles I, III, IV)

**Height plane (§5 step 3, FR-014, SC-001).**
- Attack: `h = 2 × (d + W)` is one tilted plane only if `d` is a **signed** distance (positive on the plot side) to the **infinite** line through the frontage edge. §5 never says which side is the plot; a sign slip flips the roof.
- Fix:
  1. Reorder corners counter-clockwise (from the sign of the polygon's area), whatever the click order. The plot then lies left of every edge.
  2. Frontage edge: the edge nearest a mapped road is suggested (FR-006), arrowed toward the road, changed by clicking another. Outside the snapshot the user picks.
  3. Concave plots can reach past the frontage line (`d` < 0). Keep the sign: height there is lower, so stricter (Principle II). Where `h` ≤ 0, cut the envelope at `h` = 0 with §5 step 5's half-plane cut (keep one side of a line), so the roof never goes underground. Notice: "Part of the plot lies in front of the frontage line; road assumed straight" (also FR-052). Nothing left → "This edge leaves no buildable height; pick another edge".
- Proof (Stage 6, test first), hand-computed, not the formula re-run: (a) SC-001: setback 6 m, W 30 m → 72 m at the street-side line; (b) synthetic 80 × 80 m square: 72 m front, 2 × (74 + 30) = 208 m back; (c) same plots reversed, moved, rotated: identical heights; (d) an L-shape crossing the frontage line, cut worked by hand. fast-check: `h` never falls moving away from the road, ≥ 0 at every vertex.
- Residual: Low.

**Different setbacks per edge (FR-020, SC-002).**
- Attack: §5 step 2 uses one Clipper2 `InflatePaths` distance for every edge. Low-rise plots (SC-002's 8 m road) need the road offset (BMA ข้อ 50) on the frontage, neighbour offsets elsewhere. And "6 m all round" applies only at ≥ 23 m, which depends on the envelope: a loop.
- Fix: inset by the smallest offset, then subtract a strip along each edge needing more (Clipper2 boolean difference), extended past the edge ends (stricter at corners). Intersecting half-planes would wrongly fill concave plots. Break the loop: two envelopes, MR 33 (6 m) and low-rise (cap below 23 m); each design uses its class's (FR-012).
- Proof (Stage 7): 8 m-road fixture worked by hand from the cited offsets; fast-check, ≥ 20 random plots: every inset vertex at least its edge's offset away (SC-004).
- Kill: not green by end of day 1 → largest offset on every edge (stricter), stated.
- Residual: Low–Medium.

### 7.2 Load, size, hiding

**Site file size.** 812 BMA buildings in a 600 m circle (1.13 km²) ≈ 720 per km² (§3.6). The zone is 10.6 km²; zone + 500 m lies inside the widened box, 6.7 × 5.6 km = 37.5 km² (§3.2). So **~7,600 to ~27,000 buildings** (one dense sample) plus OSM gap-fill. Bytes unmeasured: the Stage 6 script prints area, count, compressed bytes. Name it `.json`; proof 3 checks `Content-Encoding`.

**Results first (SC-007).** Default-preset rules and designs are pure maths: show them before the 3D code (a later download), site file or third-party hosts arrive. Whether "results" includes 3D is Stage 3's call; proof 3 times both.

**Hiding in-plot buildings (FR-042).** **Feature-state** (a per-building flag styling reads without reloading data) drives `fill-extrusion-height` [MapLibre style spec, Layers]; ids via `promoteId` [maplibre-gl-js `map.ts`]. "Inside" = footprint centre inside the outline (FR-052). On drag start, shortlist buildings in the plot's box plus a margin; each frame tests only those.

### 7.3 Proof plan (ranked, ~1 working day, hours estimated)

| # | Proof (stage, hours) | Method | Kill criterion → fallback |
|---|---|---|---|
| 1 | Geometry (6–7, 3 h) | §7.1 Vitest fixtures | Height plane: no fallback, must pass |
| 2 | Zone snapshot (6, 0.5 h) | Script over Thai VPN; benchmark → พ.5, FAR 10, OSR 3 (Thai digits normalised); sha256 | No answer in 30 min → credited KNS zones; OSM-only buildings |
| 3 | Cold load ≤ 5 s (6, 2 h) | Playwright, preview deploy, empty cache, throttle profile in `plan.md` (proposal: 10 Mbit/s, 40 ms); navigation → results text, → first 3D draw; 5 runs | Results > 5 s → bake default results into the HTML, defer map bundle. 3D > 5 s → presets' surroundings first |
| 4 | Orbit ≥ 30 fps (7, 2 h) | Visible (headed) Chrome, full site, scripted 10 s orbit; frame times via `requestAnimationFrame`; **p95** (95 % of frames this fast or faster) | p95 > 33 ms on Intel/AMD laptop or > 16.7 ms on Mac → pixel ratio 1; extrude within ~600 m only; antialiasing off |
| 5 | Update ≤ 0.1 s (7, 2 h) | Vitest: full compute incl. two envelopes and "Recommend one", benchmark and 100-corner plot, 200 runs. Playwright: 50 drag steps, input → second `requestAnimationFrame` after the update | Compute p95 > 50 ms → "Recommend one" on drag end, then a Web Worker (background thread). End-to-end p95 > 100 ms → re-hide buildings on drag end |

**Test machine.** The user's Mac (model in `plan.md`) has integrated graphics, but Apple-silicon GPUs outpace typical Intel/AMD laptop graphics, and Chrome throttles CPU, not GPU (both unverified). So the Mac must pass with a 2× margin (16.7 ms, full screen); any Intel/AMD-graphics laptop runs proof 4 at 33 ms. GPU-less cloud VMs render in software: they don't count. Mac-only leaves SC-006 Medium, stated in the write-up. Edge Case e2e tests (SC-008) come per story (Principle IV).

### 7.4 Other stack choices

| Choice | Attack | Fix | Proof | Residual |
|---|---|---|---|---|
| Three.js in MapLibre custom layer | Shared GPU settings; see-through order; 32-bit jitter | MapLibre sets defaults before and restores state after a custom layer draws [maplibre-gl-js `draw_custom.ts`]; Three calls `resetState()` (unverified for r187). Envelope last, no depth writes; metres about a 64-bit plot origin | Stage 7 screenshots | Low |
| Building snapshot | BMA/OSM duplicates; 2019 data; 9998 storeys; personal fields | Matching footprints → BMA; overlapping but different → OSM (likely newer), counted as conflict. Counter: official storeys × assumed floor height / OSM tags / estimate (FR-041). 9998/0/null → estimate. `outFields` whitelist | Stage 6: only whitelisted keys | Low |
| Zones via Thai-IP snapshot | Plots outside พ.5 | Snapshot all of layer 8, **lazy-loaded** (fetched only when needed). GitHub Actions: worthless, it targeted the dead `3d-cpd` server | Proof 2 | Low |
| Cloudflare Workers | SPA fallback may serve `index.html` with 200 for a missing data file (unverified) | **Schema check** (rules each field must meet) on every data file → "surrounding city could not load" | Stage 8: renamed file | Low |
| TypeScript 6.0.3 | Changed defaults break scaffold (unverified) | Set `strict`, `types`; else 5.x after 30 min | Stage 6 scaffold checks | Low |

### 7.5 Break attempts (SC-008, FR-054)

| Attempt | Behaviour and proof |
|---|---|
| Tampered link (NaN, 100,000 corners, width −5) | Schema: 3–100 corners, finite coordinates, latitude within ±85°, width whole metres 1–200 (proposed). Fail → "link could not be read" + default preset. fast-check fuzz: decoder never throws |
| Plot outside snapshot or Bangkok | "Surrounding city not loaded here"; other zone → "พ.5 as a what-if"; no zone → "pick one"; station flag defaults No (stricter). e2e: Chiang Mai, another zone, §3.3's no-zone BTS point |
| Plot spanning two zones | Majority zone, To settle row, override |
| GPU context loss | MapLibre rebuilds its style; layers must be re-added on the next `style.load` [maplibre-gl-js `events.ts`]. "3D paused", then re-add our layer and flags; tables work. Forced via `WEBGL_lose_context` |
| No WebGL2; basemap/search down | Catch `GPUInitializationError`; plain ground; inline message |

### 7.6 Amend (recommended, not applied)

1. **§5 steps 2–3:** corner order, plot-side `d`, `h` = 0 cut; edge strips; two envelopes.
2. **§3.2, §4.3:** 7.6k–27k buildings; shortlist hiding; per-frame updates, no debounce; §7.3 plan.
3. **§1, §3.3:** lazy city-wide layer 8; drop GitHub Actions.
4. **§3.2, §3.5:** merge rule; three-group counter; schema-checked `.json` data.
5. **Stage 3 `plan.md`:** throttle, machines, SC-007 "results"; FR-052 assumptions via `/revisit`.

**Verdict: GO with changes.** No swap: every attack has a cheap in-stack fix. Geometry fixes are must-do; 30 fps stays Medium until measured off-Apple.
