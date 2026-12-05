## 7. Adversarial verdict

Attacks on the stack as it stands in §1 and §3.6, each with clause at risk, cheap fix, **early proof** (the settling test and its stage) and residual risk. Performance items add a **kill criterion**: the measured result that triggers a named fallback. Stages: 3 = architecture, 6 = Story 0, 7 = build, 8 = browser checks. Sources checked: Cloudflare Workers docs, MapLibre style spec (Context7); other new library claims are marked (unverified).

### 7.1 The five focus items

**1. First result in ≤ 5 s (SC-007).**
- Attack: the site file outgrows §1. "~14k buildings" is OSM density near the benchmark (426 in a 600 m circle, ≈ 1.13 km²) × the พ.5 box widened by 500 m (6.7 × 5.6 km ≈ 37.5 km²). The BMA survey has 812 in that circle (§3.6), so the same sum gives **~27k**: rough, from one central sample. The 1–2 MB estimate was for 14k; real size unmeasured. Whether Cloudflare compresses `.geojson` is (unverified).
- Fix: **results first**. The default preset's rules and design numbers are pure maths: show them before the 3D code (code-split: a separate, later download) and site file arrive, never waiting on third-party hosts. Long-cache hashed files via `_headers` (verified).
- Early proof (Stage 6): Playwright on the preview deploy, empty cache, throttled to a "normal broadband" profile that Stage 3 writes into `plan.md` (the spec gives no number). Record time to results, site-file size, `Content-Encoding`.
- Kill: results after 5 s → load a ring around the presets first, the rest later; drop unused properties; round coordinates.
- Residual: Low once measured.

**2. ≥ 30 fps orbit on integrated graphics (SC-006).**
- Attack: ~27k **extrusions** (footprints pulled up into blocks), a see-through envelope and antialiasing (edge smoothing) cost GPU time. A pass on an Apple-silicon Mac (integrated but stronger than typical) is weak evidence.
- Fix: opaque neighbours; the envelope is the only see-through mesh.
- Early proof (Stage 7 first 3D story; repeat Stage 8): scripted 10 s orbit, full site loaded, counting frames, in a visible (headed) browser on the integrated-graphics laptop named in `plan.md`. Headless runs may render in software (unverified); they do not count.
- Kill: median below 30 fps → in order: pixel ratio 1 (fewer pixels per frame); extrude only buildings within ~600 m (FR-040 needs ~500 m), rest flat; antialiasing off.
- Residual: Medium until measured.

**3. Every change visible in ~0.1 s (SC-005, Constitution III).**
- Attack: a corner drag re-runs rules, envelope, designs, "Recommend one" over all types (FR-037) and re-hides in-plot buildings (FR-042). The old "debounce" (wait for input to pause) adds delay on purpose.
- Fix: one update per animation frame, no timer. Hide in-plot buildings with **feature-state** (a per-building flag styling can read): `fill-extrusion-height` accepts it (verified); needs stable ids (`promoteId`). That it skips re-processing the data is (unverified).
- Early proof (Stage 7): Vitest timing of the full compute on the benchmark; Playwright drag measuring input-to-frame time at **p95** (95 % of updates this fast or faster).
- Kill: compute alone over 100 ms → Web Worker (background thread) or "Recommend one" on drag end. p95 over 100 ms with fast compute → re-hide buildings on drag end only. The slow part shows "updating" (FR-054).
- Residual: Low.

**4. Plots outside the pre-built area (FR-005/006/008/040).**
- Attack: outside พ.5 + 500 m there are no buildings, roads or station buffers; a Bangkok plot in another zone would wrongly read "no zone data".
- Fix: snapshot all of layer 8 but **lazy-load** it (fetched only when needed), so SC-007 is untouched; size unmeasured (KNS's city-wide copy: 1.4 MB, §3.3). Notices: "surrounding city not loaded here"; the spec's "showing พ.5 rules as a what-if"; outside Bangkok, "no zone data, pick one". User picks the edge; width required; station flag defaults to "No (unknown)", the stricter choice (Principle II). Recheck §3.3's no-zone BTS point on official data.
- Early proof (Stage 8 e2e): plots in Chiang Mai, another Bangkok zone, and the BTS point show the right notice, no crash.
- Residual: Medium (documented gap; scope is พ.5).

**5. Reviewers trying to break it (SC-008, FR-054).**
- Attack: tampered share link (NaN corners, 100,000 corners, width −5), extreme assumptions, crossing edges, no WebGL2, GPU **context loss** (browser discards GPU memory), third-party hosts down. Trap (verified): under `not_found_handling: single-page-application`, a missing file returns `200 OK` with `index.html`, so a bad data path looks like success.
- Fix (one strong layer): a **schema check** (rules every field must meet, with caps) on link, inputs and every data file. Bad link → "link could not be read" + default preset; bad input → in-place message, last result marked out of date. Results and 3D panels fail separately: a 3D error shows a message there; tables keep working. Catch `GPUInitializationError` (§3.1); the map's draw loop needs its own catch, as it runs outside the UI framework.
- Early proof: Stage 7 fast-check fuzz (random inputs): link decoder never throws. Stage 8: one e2e per Edge Case; forced loss via `WEBGL_lose_context`; Playwright blocks OpenFreeMap and Photon; one renamed data file.
- Residual: Low.

### 7.2 The other stack choices

| Choice | Attack | Fix | Early proof (stage) | Residual |
|---|---|---|---|---|
| Three.js in a MapLibre custom layer | Shared GL state (GPU global settings); see-through draw order; 32-bit GPU number jitter at city scale (FR-021) | `resetState()` before drawing (unverified for r187); envelope last, depth-write off; estimates shown by colour, not opacity; model matrix built in 64-bit about the plot origin, so the GPU sees small numbers | Stage 7: screenshot comparison, two angles, max zoom | Low |
| Building snapshot (§3.6) | BMA and OSM draw one building twice; 2019 data; 9998 storeys; personal fields | Drop OSM buildings centred in a BMA footprint; 9998/0/null → "estimate" (FR-041); keep the `outFields` whitelist (Principle I) | Stage 6: only whitelisted keys committed | Low |
| Zones via Thai-IP snapshot | Needs the user's VPN | First Stage 6 task, 30-minute timebox, commit with **sha256** (file fingerprint); else zones → credited KNS copy, buildings → OSM only (33 % heights). GitHub Actions has no value now: it targeted the old server | Stage 6: benchmark point → พ.5, FAR 10, OSR 3 (Thai digits normalised) | Low |
| Exact tilted plane (§5) | `2(d + W)` is a plane only if `d` is the **signed** distance to the **infinite** frontage line; segment or unsigned distance folds the roof. Concave plots can reach the road side (`d` < 0) | Signed `d`, **no clamp**: negative `d` gives a lower, stricter height (Principle II) and keeps one plane. Add "road straight along the chosen edge" to assumptions (FR-052) | Stage 6/7, failing test first (Principle IV): 72 m benchmark; fast-check: roof = formula at sampled points; Clipper2 inset inside plot, no spikes, ≥ 20 random plots (SC-004) | Low |
| TypeScript 6.0.3 | Changed defaults (`types`, `strict`) may break the scaffold's type-check (unverified) | Set them explicitly | Stage 6: typecheck, lint, tests on the bare scaffold; else TypeScript 5.x after 30 minutes (§4.2) | Low |

Cloudflare Workers stands; its risks are in items 1 and 5.

### 7.3 Amend (recommended, not applied)

1. **§1, §3.3, §4.1:** zones = Thai-IP snapshot of all layer 8, lazy-loaded; drop GitHub Actions.
2. **§3.2, §4.3:** ~27k buildings, size unmeasured; stable building ids.
3. **§4.3:** results first; per-frame updates; three kill criteria.
4. **§5 step 3:** signed `d`, no clamp; straight-road assumption for FR-052 via `/revisit`.
5. **§3.5:** SPA trap; schema-check data files; `_headers` cache.
6. **Stage 3 `plan.md`:** broadband throttle profile and test laptop.

**Verdict: GO with changes.** No swap; six cheap amendments close the gaps. 30 fps and outside-extract coverage stay Medium until measured in Stages 7–8.
