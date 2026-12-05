# Critique of r1-A (critic, round 1)

Lookups (4/5): Context7 `/maplibre/maplibre-gl-js` ×2, `/llmstxt/developers_cloudflare_workers_llms-full_txt`, `/microsoft/typescript-website`.

## W1. Fails the brief's format: no proofs, no clause citations, no kill criteria
Brief: "Each attack needs … why it matters (cite SC/FR/principle) … an early proof … A kill criterion … is required for the performance items." No row cites an SC/FR; only row 1 names a proof. The three performance rows have no threshold and no fallback trigger. The candidate admits the loop "was not run": it is the old §7, copied.
Superior: every row gets "Proof (stage)", and SC-005/006/007 get numeric kill lines. Example: "Stage 6 story 0: Playwright trace of default preset; kill if results appear after 5 s on the stated throttle profile → split site file by radius."

## W2. "Debounce corner drags" violates SC-005 / Constitution III; FR-042 never attacked
Row: "Live update > 0.1 s | Low | … debounce corner drags". Constitution III demands "~100 ms of perceived latency"; a debounce adds delay by design. The costliest live step is missing: FR-042 (hide buildings inside the plot) re-runs on every corner move. Verified: a GeoJSON *source* `filter` runs on the worker before geojson-vt tiling (`geojson_worker_source.ts`), so hiding by source filter or `setData` re-tiles ~14k buildings per drag step. Cost (unverified), but "Low" is a guess.
Superior: rules/envelope recompute on every pointer move. In-plot building ids come from a main-thread spatial index, hidden via a *layer* filter or feature-state (feature-state on `fill-extrusion-height`: unverified; prove in Stage 6). Proof: Playwright corner drag, input-to-frame timing. Kill: p95 > 100 ms → hide buildings on drag end only, site layer marked "updating" (FR-054: never stale-as-current).

## W3. The "exact plane" claim is unexamined
§5: `d(p)` = "perpendicular distance from p to the frontage edge line"; FR-014: distance "at right angles … to the far side of the frontage road".
- `2(d + W)` is a plane only for **signed** distance to the **infinite** line. Distance to the edge *segment* is curved near its ends.
- On skewed or concave plots, part of the plot can lie road-side of that line: signed `d` goes negative, unsigned `d` folds into a V. Neither is the law.
- FR-014 implicitly assumes the far road edge is straight and parallel to the chosen edge; curved roads or a frontage drawn as several short edges (FR-006 allows one) break it.
Superior: define `d` = signed distance to the infinite line, clamped ≥ 0; fast-check properties (height at street-side setback line = `2(setback + W)`; no envelope vertex above the plane); fixed tests for a skewed plot and a multi-edge frontage; in-place notice when plot vertices lie road-side. Proof: Stage 6 geometry story, RED first (Principle IV).

## W4. Outside the extract / outside zone data is understated
Row: "Rules/envelope/designs work anywhere … Option: widen the extract if size allows". Missed:
- FR-006 edge suggestion and FR-008 station prefill both need the extract; outside it there is nothing to suggest.
- §3.3: the Ratchadamri BTS point returns **no zone**, and "ขาว"/"ทหาร" areas are omitted, so "no zone" happens *inside* central Bangkok, not only outside it.
- "If size allows" has no number; Overpass took 37–48 s for 600 m (§3.2), so a wider build is unmeasured.
- The 1.4 MB all-Bangkok zone file is absent from the SC-007 budget.
Superior: three distinct notices (city not loaded / no zone data here / zone not supported → what-if). Without the extract, road edge is required, station flag defaults to "No (unknown)". Ship only zone polygons touching the extract bbox. Proof: Stage 8 e2e draws a Chiang Mai plot and a plot on the BTS gap point; asserts notices, no crash (SC-008).

## W5. Attacks the brief named, all missing
- **WebGL context loss** (the browser discarding GPU state). Verified, MapLibre `CustomLayerInterface`: custom layers "should appropriately handle … `webglcontextlost` and `webglcontextrestored`". Three.js buffers die with the context. Fix: rebuild renderer on restore; tables stay visible. Proof: e2e via `WEBGL_lose_context`.
- **Share-URL tampering** (US4-2, FR-054): no row. Expect NaN coordinates, 10⁵ vertices, crossing edges, width −5. Fix: one schema check with caps; failure → "link could not be read" + default preset. Proof: fast-check fuzz of the decoder.
- **GitHub Actions → BMA**: rated Low, yet §4.1 saw resets from IN and TH; Actions success is KNS.MAP's claim, not ours. Fix: run the ingest as the first Stage 6 task, 30-minute timebox. Kill: no data → fallback with sha256.
- **Float precision**: MapLibre's Babylon example says high-precision matrices are "Important to prevent jitter at mercator scale". Three uses 32-bit floats (~7 digits). Fix: build the model matrix in 64-bit on the CPU about the plot origin.
- **Safari/Firefox**: no proof. Add Playwright WebKit and Firefox projects for the default-preset test.
- **TypeScript 6.0**: no row. Verified (6.0 release notes): `types` defaults to `[]`, `noUncheckedSideEffectImports` and `strict` default true, so test globals and `import './x.css'` may fail type-check until types are declared (Vite interaction unverified). Fix: Stage 6 story 0 runs `tsc --noEmit` on the bare scaffold.

## W6. Translucency mitigation contradicts FR-041 styling and US2-5
Row: "Neighbours drawn opaque; envelope translucent with depth-write off". The next row's "estimates styled differently" invites lighter/translucent estimates, breaking "opaque". US2-5 puts designs *inside* the envelope; Three sorts transparent objects per object, not per triangle (unverified for r187), so the envelope's own back/front faces can mis-order with depth-write off.
Superior: style estimates by colour or hatch, never opacity; draw designs opaque, then envelope back faces, then front faces (`renderOrder`). Verified: custom layers draw in the translucent pass in layer order, so add it above the extrusion layer. Proof: Stage 7 screenshot diff at two camera angles.

## W7. Ratings with no measurement
- "< 30 fps | Low | MapLibre handles city-scale extrusions routinely": unsourced; ignores envelope overdraw and antialiasing (MapLibre examples enable `antialias` "so custom layers are antialiased").
- "est. 1–2 MB compressed": never measured. Verified: Workers static assets default to `Cache-Control: public, max-age=0, must-revalidate`; whether `.geojson` is compressed is unverified.
Superior: read transfer size from a real preview response; render the rules table before the 3D bundle loads. Kill: median orbit < 30 fps on the target laptop → lower pixel ratio, then cull to 600 m.

Also: "GL state", "depth buffer", "depth-write", "code-split", "cull", "debounce" lack the beginner glosses the brief requires.

## Scores (1–10)
Correctness vs spec **3** · Evidence/verifiability **2** · Actionability **2** · Cost-fit **6** · Beginner clarity **4**
