# Technical Research & Stack Verdict (Stage 2)

> Inputs: `specs/001-plot-feasibility-tool/spec.md`, `.specify/memory/constitution.md` v1.0.0, `docs/research/references/COMPETITORS.md` (tech-stack hints).
> Researched 2026-12-05 with Context7 (library docs), npm registry, direct probes (curl / Overpass), `treg` (one routed fetch, timed out) and web search.
> Linear: PK-31. Decisions confirmed by the user on 2026-12-05 (see §1).

## 1. Verdict (one screen)

| Capability | Chosen | Confirmed by user |
|---|---|---|
| 3D scene + basemap | **MapLibre GL JS 6.x** (basemap, road labels, neighbour buildings as `fill-extrusion`) **+ Three.js r187 in a MapLibre custom layer** (envelope + designs) | Yes |
| Site data (buildings, roads, stations) | **Pre-built static snapshot.** Buildings: **official BMA building survey** (`Landuse_Building` layer 0: footprints + `BL_NSTOREY`, 93 % filled near the benchmark) with OpenStreetMap filling gaps (buildings after the 2019 update); roads + names: OSM (official road widths pending, §3.6); stations: **official BMA 500 m station buffers**. Each building tagged `height_source` = official storeys / OSM / estimate | Yes (source upgraded after user found the BMA portal, §3.6) |
| Zone boundaries | **Official BMA CityPlan GIS** `CPUD_MapService/comprehensiveplan_2556` layer 8 (zone, sub-zone, FAR, OSR, law links per polygon), snapshotted by a script run from a Thai IP and committed with sha256; never called at runtime. KNS.MAP extract kept only as a cross-check | Yes (upgraded, §3.6) |
| Hosting | **Cloudflare Workers static assets** (`not_found_handling: single-page-application`); deploy only on manual confirmation | Yes |
| Plot drawing | ~~Terra Draw 1.40 + MapLibre adapter 1.5~~ → in-house on MapLibre (`src/map/draw.ts`) | Default; **changed 2026-12-06 (PK-42, ADR-002 amendment)** |
| Setback inset | `clipper2-ts` 3.0 (`InflatePaths`, negative delta, miter join) | Default |
| Envelope solid | Own code: inset polygon → `earcut` 3.2 triangulation → vertices lifted to the height-plane formula (exact, see §5) | Default |
| Place search | Photon public API (komoot) + one-click presets | Default |
| Tests | Vitest 5.1, fast-check 4.11 (random plots, SC-004), Playwright 1.65 | Default |
| Language / build | TypeScript **6.0.3 pinned** (not 7.x, see §6), Vite 8.4; UI framework proposed React 19.3 + zustand 5.1, ratified in Stage 3 ADR | Default |
| Remote compute (Modal / Agent 37) | **None.** All geometry is procedural and runs in the browser in milliseconds | Default |
| Asset generation (fal.ai / forma-mcp) | **None.** Massings are computed boxes, not generated assets; nothing to model or render offline | Default |

## 2. Capabilities the spec needs

From `spec.md`: draw any simple polygon on a map (FR-001), detect zone (FR-005), suggest road edge + prefill right-of-way (FR-006/007), station proximity (FR-008), envelope from real outline with sloped height plane (FR-014, FR-020/021), three designs inside the envelope (FR-030+), real buildings and roads within ~500 m with measured-vs-estimated counter (FR-040/041/042), instant updates (SC-005 ≈ 0.1 s), ≥ 30 fps on integrated graphics (SC-006), first result ≤ 5 s (SC-007), shareable URL (FR-051), public link with no sign-in.

## 3. Option comparison (plain English)

### 3.1 3D engine

| Option | Speed / footprint | Fit to spec | Verdict |
|---|---|---|---|
| **MapLibre 6 + Three.js custom layer** | One WebGL2 context; MapLibre renders thousands of extruded buildings on the GPU; Three draws only our few meshes | Basemap, road names (FR-040), neighbour extrusions and our sloped envelope in **one** camera; `renderingMode: '3d'` shares the depth buffer so our meshes hide correctly behind real buildings | **Chosen** |
| MapLibre + deck.gl 9.4 | Similar | Flat-topped extrusions are easy; the sloped envelope needs a custom mesh layer; translucency/edge styling harder | Rejected: more work for the one shape we care most about |
| Three.js/R3F only + separate 2D draw map | Full control | Loses basemap, road labels and context in 3D unless rebuilt by hand; two views to sync | Rejected |
| CesiumJS / Google Photorealistic 3D Tiles | Heavy (MBs of tiles, GPU-hungry) | Photoreal city, but needs a billed API key exposed in a public app, attribution rules, and risks SC-006 on integrated graphics | Rejected (3D Cityplanner offers it only as bring-your-own-account) |

Evidence: 5 of 6 competitors show Mapbox/MapLibre-style basemap + OSM extrusions (`COMPETITORS.md`).
Docs: MapLibre `CustomLayerInterface` (render receives `modelViewProjectionMatrix`; MapLibre resets GL state after `render`; blend func is premultiplied alpha) and `MercatorCoordinate.fromLngLat` / `meterInMercatorCoordinateUnits` for placing metre-scaled meshes ([custom_style_layer.ts](https://github.com/maplibre/maplibre-gl-js/blob/main/src/style/style_layer/custom_style_layer.ts), [mercator_coordinate.ts](https://github.com/maplibre/maplibre-gl-js/blob/main/src/geo/mercator_coordinate.ts)).
**v6 breaking changes that matter** ([v5→v6 guide](https://github.com/maplibre/maplibre-gl-js/blob/main/docs/guides/v5-to-v6-migration-guide.md)): WebGL2 required (constructor throws `GPUInitializationError`, must be caught → FR-054 "never blank"); nested GeoJSON properties are now real objects (no `JSON.parse`); paint/layout setters are strictly typed.

### 3.2 Site data (surrounding buildings, roads, stations)

Measured 2026-12-05 around the benchmark site (Ratchadamri/Gaysorn, 13.7445 N 100.5410 E):

| Measurement | Result |
|---|---|
| OSM buildings within 600 m | **426**; with `height` 14; with `building:levels` 135; with either **140 (33 %)** |
| OSM roads (primary…living_street) within 600 m | **75**; with `width` **0**; with `lanes` 49; named 70 |
| Overpass response time (main server) | **37.6 s** (buildings), **48.0 s** (roads) |
| Overpass mirrors (`private.coffee`, `kumi.systems`) | Both returned a server error (`open64: No such file … osm3s_osm_base`) |
| Zone พ.5 extent (from zoning extract) | 7 polygons, **10.6 km²**, bbox 5.7 × 4.6 km (100.5126–100.5651 E, 13.7163–13.7575 N) |

| Option | Speed | Measured-vs-estimated counter (FR-041) | Verdict |
|---|---|---|---|
| **Pre-built extract** (Overpass at build time → GeoJSON, ~14k buildings for พ.5 + 500 m, est. 1–2 MB compressed) | One static file from the CDN; MapLibre tiles GeoJSON in a worker | Yes: script writes `height_m` and `height_source` (`map` if `height` or `building:levels`, else `estimate`) | **Chosen** |
| Live Overpass per plot | 37–48 s observed, mirrors down | Yes | Rejected: breaks SC-007 (≤ 5 s) and "never blank" |
| OpenFreeMap vector tiles only (`building.render_height`) | Instant, no key, MIT/CC0 + ODbL | **No**: `render_height` already blends real and defaulted heights | Rejected for buildings; **kept for the basemap** (roads, labels, water, land) |
| Overture Maps buildings | Global, monthly releases, some ML heights | Unknown Bangkok height fill-rate (not found in release notes) | Deferred: could improve estimates later |

Consequences for the spec:
- **Road right-of-way cannot come from map data** (OSM 0/75 `width`; official BMA road layers also lack it, §3.6; official total `RC_LANE` is the estimate basis). Prefill = researched value for presets (e.g. Ratchadamri 30 m), otherwise an estimate from `lanes`, labelled "estimate — confirm", and the user must confirm (FR-007 already allows this).
- Height estimate rule for untagged buildings: a stated default (to be set in Stage 3, e.g. levels × 3.2 m with a default level count per OSM `building` type), shown as an assumption.
- Plots drawn **outside the pre-built extent** get the spec's "surrounding city could not load" notice; rules/envelope/designs still work.
- Stations: OSM `railway=station` / `public_transport=platform` in the same extract, for the 500 m test (FR-008).

### 3.3 Zone boundaries (superseded by §3.6: official CityPlan GIS is now primary)

| Option | Provenance | Verdict |
|---|---|---|
| ~~Own CI ingest from BMA ArcGIS~~ (dropped: server dead from every network tried; §7.4) `http://3d-cpd.bangkok.go.th/ArcGIS/rest/services/DOL/LupDolWms/MapServer`, layer 1 "ผังเมืองรวม 2556" (layer 0 = planned roads) | Primary (BMA City Planning and Urban Development Dept). ArcGIS 10.0: no GeoJSON output, page by object id, source CRS EPSG:32647 | **Chosen**, run as a GitHub Actions job in Stage 6 |
| **Fallback: KNS.MAP extract** `public/data/bkk-zoning-current.geojson` (498 zones, 1.4 MB, properties `zone`, `category`) | Secondary copy of the same service (their ingest also runs on GitHub Actions). States: no BMA licence; plan is a ministerial regulation, which Copyright Act B.E. 2537 s.7 excludes from copyright; service omits "ขาว" and "ทหาร" areas | Used only if our ingest fails; credited; sha256 recorded |
| Hand-trace from gazette map | Slow, inaccurate | Rejected |

Spot check of the KNS extract (point-in-polygon): Ratchadamri/Gaysorn → **พ.5**, Siam → **พ.5**, Sathorn/Silom → **พ.5**; Ratchadamri BTS point (100.5394, 13.7398) → **no zone** (likely an omitted area, e.g. Royal Bangkok Sports Club). Zone counts include ย.10 × 13 (stretch zone available).
Not used: other candidates' public repos for this assignment surfaced in search; they were **not opened**.

### 3.4 Geometry libraries

| Need | Option | Notes | Verdict |
|---|---|---|---|
| Inset plot by setbacks | **`clipper2-ts` 3.0.0** (TS port of Clipper2, BSL-1.0) | `InflatePaths(paths, -delta, JoinType.Miter, EndType.Polygon, miterLimit ≥ 2)`; negative delta shrinks closed paths; miter limit squares off acute-angle spikes (spec edge case "no spike artefacts") ([docs](https://www.angusj.com/clipper2/Docs/Units/Clipper/Functions/InflatePaths.htm)) | **Chosen** |
| | `@turf/turf` 7.5 `buffer` (JSTS) | Works in lng/lat, rounder corners, heavier | Rejected for the core; turf modules OK for area/measure helpers |
| | `clipper-lib` 6.4 / `clipper2-js` 1.2 | Stale (2022 / 2024) | Rejected |
| Triangulate envelope roof/floors | **`earcut` 3.2.4** | Same triangulator MapLibre uses | **Chosen** |
| Solid CSG | `manifold-3d` 3.5 (WASM) | Exact CSG, but a WASM dependency for a shape we can build exactly with plain math (§5) | Rejected (revisit only for corner/two-road planes) |

### 3.5 Drawing, search, hosting, tests

- *Superseded 2026-12-06 (PK-42, ADR-002 amendment): drawing is built in-house on MapLibre, because Terra Draw refuses a crossing edit instead of keeping it drawn red (AC4) and closes shapes on a first-point click instead of our Confirm (AC5). The research below is kept as the record.* **Terra Draw 1.40** (MIT) + `terra-draw-maplibre-gl-adapter` 1.5: `TerraDrawPolygonMode` with `ValidateNotSelfIntersecting` on `finish`/`commit`; `TerraDrawSelectMode` flags for draggable corners and midpoints ([modes guide](https://github.com/jameslmilner/terra-draw/blob/main/guides/4.MODES.md)). Rejected: `mapbox-gl-draw` (Mapbox-first, older).
- **Photon** (komoot public API): search-as-you-type; fair-use only, throttled, "demo and testing", no SLA. Mitigation: presets are the main path, search failure shows an inline message. Rejected: **Nominatim** (OSMF policy discourages app autocomplete).
- **Cloudflare Workers static assets**: 25 MiB per file, 20,000 files (free) ([limits](https://developers.cloudflare.com/workers/platform/limits)); SPA fallback via `not_found_handling: "single-page-application"` ([static assets](https://developers.cloudflare.com/workers/static-assets)). Our largest file (site extract) is far below 25 MiB. Rejected: Vercel (equal fit; Cloudflare plugin already configured; a comparable project's Vercel previews needed login).
- **Basemap tiles**: OpenFreeMap (no key, no request caps stated, commercial OK, as-is with no SLA) ([openfreemap.org](https://openfreemap.org), [ToS](https://openfreemap.org/tos/)). Fallback if down: plain background + our own roads from the extract.
- **Tests**: Vitest 5.1 (Vite 8 peer), fast-check 4.11 for ≥ 20 random valid plots (SC-004), Playwright 1.65 for e2e (SC-008).

### 3.6 Official BMA CityPlan GIS (found after the user's `site:bangkok.go.th` search)

Server: `https://cityplangis.bangkok.go.th/arcgis/rest/services` (ArcGIS **10.71**: `f=geojson`, normal paging, `maxRecordCount` 1000, source CRS EPSG:32647, copyright "สำนักการวางผังและพัฒนาเมือง กรุงเทพมหานคร"). **Answers only from a Thai IP** (worked on the user's TH VPN; with the VPN off: `SSL_ERROR_SYSCALL`). So the app must never call it at runtime: data is snapshotted at build time and committed.

| Layer | What it gives us | Probe result (2026-12-05, point 100.5410 E 13.7445 N) |
|---|---|---|
| `CPUD_MapService/comprehensiveplan_2556/MapServer/8` แผนผังกำหนดการใช้ประโยชน์ที่ดิน | Zone polygons with `LUP_ZONE`, `LUP_SUBZON`, `LUP_FAR`, `LUP_OSR`, setbacks, max height, `LAW_URL`, `TABLE_URL` | `พ.๕` / sub-zone `พ.๕-๒`, FAR **10.0**, OSR **3.0**: matches our own reading of the gazette (independent cross-check of Principle I numbers). Zone codes use **Thai digits** → normalise. Includes `ส.` zones that the KNS extract lacks |
| `bma/ComprehensivePlan/MapServer/1` ระยะห่างจากสถานีรถไฟฟ้า 500 ม. | Official 500 m station buffers (`STA_NAME`, `STA_TYPE`, `DISTANCE`) → prefill FR-008 | Point is inside the **Chit Lom (BTS)** 500 m buffer |
| `CPUD_MapService/Landuse_Building/MapServer/0` การใช้ประโยชน์อาคาร | Official building footprints, `BL_NSTOREY`, `BL_TYPE` (survey 1:4000, 2008, last updated **2019 / พ.ศ. 2562**) | 812 buildings within 600 m; **757 (93 %) with a valid storey count** (1–69); 1 sentinel (9998), 54 zero/null; `BL_HEIGHT` always 0 → height = storeys × assumed floor height |
| `SERVICE_PUBLIC/Basemap4000_Public/MapServer/6` เส้นกึ่งกลางถนน and `bma/Basemap/MapServer/2` ถนน | Road centrelines with `RC_RWIDTH`, `RC_SWIDTH`, `RC_TWIDTH`, `RC_MWIDTH`, `RC_LANE`, `WIDTH` (update year 2561 / 2018) | **No usable right-of-way.** Within 600 m: 134 / 135 segments; `WIDTH` 0 on all; `RC_TWIDTH` filled on 6 only (e.g. Ratchaprarop 18, Phetchaburi 21); `RC_RWIDTH` values 501 / 1330 / 1400 are codes, not metres. **`RC_LANE` = total lanes** is filled on main roads (Ratchadamri, Rama I, Ratchaprasong, Phloen Chit, Henri Dunant: **6**) and sois (2). Decision: right-of-way stays an **estimate from official total lanes** (formula set in Stage 3, labelled as an assumption), presets use researched values (Ratchadamri 30 m), and the user always confirms (FR-007) |
| `comprehensiveplan_2556/1` and `bma/ComprehensivePlan/9` | Planned road projects with widths | No features within 800 m of the site: planned roads only, not existing widths |

**Privacy rule (binding for the ingest script):** the building layer also carries owner, tax ID, resident count, house number and address fields. The script requests only `OBJECTID`, geometry, `BL_NSTOREY`, `BL_TYPE`, `BL_ACT_CODE` via `outFields`; personal fields are never downloaded or committed.

Also found (for US5 gazette crops and citations): per-district 2556 plan maps at `https://cityplangis.bangkok.go.th/cpdPortal/index.php/map-download/` and the BMA "Check ผังเมือง กทม." lookup app.

## 4. Runtime constraints & findings

### 4.1 BMA server access (recorded for the transcript note)
- From an Indian IP, `*.bangkok.go.th` returned **403** (Cloudflare WAF) or timed out; one `treg` routed fetch timed out.
- With the user's VPN (exit country **TH**), `www.bangkok.go.th` answered (302), but `3d-cpd.bangkok.go.th` (203.155.220.225) **accepts TCP then resets** every request (`curl: (56) Recv failure: Connection reset by peer`, http and https). A retry with a browser user-agent was blocked by the agent's permission classifier and not pursued.
- At the user's request, a real Chrome session (Claude in Chrome, same VPN) opened `…/MapServer/1?f=pjson` (Chrome upgraded it to https) and `http://3d-cpd.bangkok.go.th/ArcGIS/rest/services`: both ended on Chrome's network error page, no content. Conclusion: the server drops connections from this network even in a browser; it is not a scripted-client block.
- KNS.MAP reports that its ingest succeeds from GitHub Actions, so Stage 6 tries that first, then falls back.

### 4.2 Versions (npm registry, 2026-12-05)

| Package | Version | Licence / note |
|---|---|---|
| maplibre-gl | 6.21.0 | BSD-3-Clause; WebGL2 required |
| three / @types/three | 0.187.0 | MIT |
| terra-draw / maplibre adapter | 1.40.0 / 1.5.0 | MIT |
| clipper2-ts | 3.0.0 | BSL-1.0 |
| earcut | 3.2.4 | ISC |
| @turf/turf | 7.5.1 | MIT (helpers only) |
| react | 19.3.1 | proposed, Stage 3 ADR |
| zustand | 5.1.0 | proposed |
| vite / vitest | 8.4.1 / 5.1.2 | |
| @playwright/test | 1.65.2 | |
| fast-check | 4.11.0 | |
| typescript | **6.0.3 (pinned)**; latest is 7.0.2 | `typescript-eslint` 8.74 peer range is `>=4.8.4 <6.1.0` |
| wrangler | 4.171.0 | ≥ 4.34 needed for the file-count limits |

### 4.3 Performance budget (amended per §7; kill criteria in §7.3)
- **Results first:** the default preset's rules and designs are pure maths and render before the 3D bundle, the site file or any third-party host loads (SC-007).
- **Live updates:** recompute once per animation frame (no debounce) during corner drags; budget compute ≤ 50 ms + one frame ≤ 33 ms (SC-005). Hide in-plot buildings with MapLibre **feature-state** (stable ids via the GeoJSON source's `promoteId`, verified in MapLibre docs). Never recreate the map on input change (keeps camera, US3 scenario 6).
- **Rendering:** neighbours opaque, only the envelope translucent; Three draws < 50 meshes; rebuild only changed meshes. Custom-layer args provide both `modelViewProjectionMatrix` and `defaultProjectionData.mainMatrix`. *(Corrected in PK-38: Mercator [0, 1] coordinates need `defaultProjectionData.mainMatrix`, as in MapLibre's custom-layer and Three.js examples; `modelViewProjectionMatrix` is in pixel world units and drew nothing.)*
- **Data:** snapshot **all** of zoning layer 8 city-wide (loaded after first result); site file kill line 2.5 MB compressed → split to ~600 m around presets + lazy rest.
- **Measured on:** Apple M4 integrated GPU only unless an Intel/AMD laptop is borrowed; the submission states this.

## 5. How the allowed space (envelope) is computed exactly

1. Plot polygon (lng/lat) → local metres (equirectangular about the plot centroid; error at plot scale is negligible).
2. Inset by setbacks, **per edge** (amended per §7.1-B): for each edge, Clipper2 `InflatePaths` on the edge as an open 2-point path with that edge's offset and `EndType.Square`; union the strips and subtract from the plot. Never lenient at inside corners; slightly strict at corners. Equal offsets reduce to the miter inset (6 m all round when MR 33 applies).
3. Height plane (BMA ข้อ 49): `h(p) ≤ 2 × (d(p) + W)`, where `d(p)` = **signed** perpendicular distance from `p` to the **infinite** frontage line (corners reordered counter-clockwise so the plot is on the positive side; negative `d` kept, being stricter; cut away where `h ≤ 0`) and `W` = right-of-way (road assumed straight). Check: 6 m setback, W = 30 m → `2 × 36 = 72 m` at the street-side line (SC-001).
4. Because `h` is linear in x, y, the roof is a **plane**: triangulate the inset polygon with earcut and lift each vertex to `h`. Walls are vertical quads between ground and roof edges. The result is exact, not an approximation.
5. Where a flat cap also applies (low-rise < 23 m), cut the inset polygon with the line `2(d + W) = cap` (a half-plane intersection via Clipper2): sloped part + flat part.
6. **Class before size** (amended per §7.1-C): each typology is generated twice: *high* (6 m envelope, only if the MR 33 road tests pass) and *low* (low-rise offsets, height < 23 m **and** floor area < 10,000 m²); keep the one with more legal floor area. A design ≥ 23 m **or** ≥ 10,000 m² is always checked against the 6 m envelope.
7. Design checks ("inside the envelope") use the same function: each floor polygon must lie inside the inset and its top must satisfy `top ≤ h` at every vertex (linear → vertices suffice).

## 6. Rejected alternatives (summary)

deck.gl (sloped mesh harder), Three-only scene (loses map context), Cesium / Google 3D Tiles (key, cost, GPU), live Overpass (37–48 s, mirrors down), OpenFreeMap heights only (no measured/estimated split), Overture (unknown Bangkok height coverage), hand-traced zones, turf/JSTS buffer for insets, `manifold-3d` CSG, Nominatim autocomplete, Vercel, TypeScript 7 (lint ecosystem not ready), Modal / Agent 37 / fal.ai / forma-mcp (no heavy compute or generated assets needed).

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

**3. Every change in ~0.1 s (SC-005).** A corner drag re-runs everything, including "Recommend one" (FR-037); a debounce (waiting for input to pause) would add delay. Fix: one update per animation frame. Hide in-plot buildings with **feature-state** (a per-building value styling reads): `fill-extrusion-height` supports it [MapLibre style spec, layers], so height 0 hides them. Budget: compute ≤ 50 ms + one frame ≤ 33 ms = 83 ms, inside 100 ms. Residual: Low.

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

### 7.5 Amend (items 1–2 applied 2026-12-05 to §4.3 and §5; item 3 goes to Stage 3 / `/revisit`)

1. **§5:** counter-clockwise corners, signed `d`, square-ended per-edge setbacks, two classes sized separately.
2. **§1, §3.3, §4.3:** results first, per-frame updates, kill criteria, city-wide layer 8, no GitHub Actions.
3. **Via `/revisit`:** messages for no WebGL2 and lost 3D; outside-Bangkok wording; FR-052 "road assumed straight".

**Verdict: GO with changes.** No swap: every attack has a cheap in-stack fix. Setback and envelope-class fixes are must-do (both could give a false Pass); 30 fps stays Medium until measured off-Apple.

## 8. Sources

- MapLibre GL JS custom layers and v6 migration (Context7 `/maplibre/maplibre-gl-js`): links in §3.1.
- Terra Draw modes guide (Context7 `/jameslmilner/terra-draw`).
- Clipper2 `InflatePaths` / `ClipperOffset` (Context7 `/websites/angusj_clipper2`).
- Cloudflare Workers limits and static assets (Context7 `/llmstxt/developers_cloudflare_workers_llms-full_txt`).
- OpenFreeMap: https://openfreemap.org , https://openfreemap.org/tos/ ; MapLibre 3D buildings example: https://maplibre.org/maplibre-gl-js/docs/examples/display-buildings-in-3d/
- Photon: https://github.com/komoot/photon ; Nominatim policy: https://operations.osmfoundation.org/policies/nominatim/
- Overture buildings: https://docs.overturemaps.org/guides/buildings
- BMA zoning service and KNS.MAP: https://github.com/Kanesuan/KNS.MAP/pull/6 , `docs/DATA_SOURCES.md` and `scripts/ingest/arcgis-legacy.mjs` in that repo (service URL, layers 0/1, paging, CRS).
- Overpass API: https://overpass-api.de/api/interpreter (probes run 2026-12-05 ~16:00 UTC, OSM base timestamp 2026-12-05T16:03:06Z).
