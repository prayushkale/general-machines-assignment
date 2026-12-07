# Performance Verification Results (V9, V10, G11 — T086)

> Story: PK-45 (release gate) · Verified: 2026-12-07 · Spec targets: SC-005 (live ≈ 0.1 s), SC-006 / V9 (3D orbit ≥ 30 fps / p95 ≤ 33.3 ms), SC-007 / V10 (cold load ≤ 5 s at 10 Mbit/s + 40 ms RTT), Contract G11.

## Test environment
- **Machine:** Apple M4 (integrated Apple Silicon GPU), macOS 27.0
- **Node:** v26.13.1
- **Browser:** Playwright Chromium (headless, hardware Metal WebGL2 via `--use-gl=angle --use-angle=metal`)
- **WebGL2 renderer string (`UNMASKED_RENDERER_WEBGL`):** `ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)`
- **Build under test:** Production bundle (`pnpm build`, Vite 8.4.1, served via `pnpm preview --port 4177 --strictPort`)

---

## 1. V9 / SC-006: 10 s 3D orbit with real site loaded

**Method:** Loaded the Ratchadamri benchmark with the real surrounding city snapshot (`data-site="ok"`, `data-status="ready"`, `data-build="ready"`), 1440×900 viewport, and continuously orbited the 3D scene via MapLibre right-button drag sweeps for 10,000 ms while recording every `requestAnimationFrame` delta.

| Metric | Measured | Target | Verdict |
| --- | --- | --- | --- |
| Frames captured (10.0 s) | 600 | ≥ 300 | **PASS** |
| Mean FPS | **60.0 fps** | ≥ 30 fps | **PASS** |
| p50 frame time | 16.7 ms | — | — |
| **p95 frame time** | **16.7 ms** | **≤ 33.3 ms** | **PASS (2.0× headroom)** |
| p99 frame time | 16.8 ms | — | — |
| Max frame time | 16.8 ms | — | — |

---

## 2. V10 / SC-007: Throttled cold load (10 Mbit/s + 40 ms RTT, cache disabled)

**Method:** 5 fresh browser contexts per scenario with CDP `Network.setCacheDisabled(true)` and `Network.emulateNetworkConditions` set to 10 Mbit/s down / 10 Mbit/s up / 40 ms latency against the local production `vite preview` server (offline basemap style stub so third-party tile latency is excluded). Measured both:
- **(a) Bare `/` (first-time visitor empty stage, PK-57):** time to rail + "No plot yet" card visible, and time to 3D map stage ready.
- **(b) Ratchadamri share link (direct to default benchmark results):** time to `64,000 m²` Result + Cut List + 3 designs, time to 3D stage ready, and time to non-blocking surrounding city fade-in (`data-site="ok"`).

### (a) Bare `/` (first-time visitor)

| Run | Rail & "No plot yet" visible | 3D stage ready |
| --- | --- | --- |
| 1 | 337 ms | 1,614 ms |
| 2 | 329 ms | 1,611 ms |
| 3 | 316 ms | 1,591 ms |
| 4 | 311 ms | 1,588 ms |
| 5 | 324 ms | 1,600 ms |
| **Median** | **324 ms** | **1,600 ms** |

### (b) Ratchadamri share link (direct to benchmark results)

| Run | Results (`64,000 m²` + 3 designs) | 3D stage + envelope ready | Surrounding city (`data-site="ok"`, non-blocking) |
| --- | --- | --- | --- |
| 1 | 436 ms | 1,714 ms | 4,998 ms |
| 2 | 434 ms | 1,720 ms | 5,006 ms |
| 3 | 421 ms | 1,698 ms | 4,979 ms |
| 4 | 414 ms | 1,691 ms | 4,995 ms |
| 5 | 409 ms | 1,798 ms | 5,140 ms |
| **Median** | **421 ms** | **1,714 ms** | **4,998 ms** |

**Verdict: PASS.** Median time to default results is **421 ms** (target ≤ 5,000 ms — **11.9× faster than budget**), and median time to full 3D stage ready is **1,714 ms**. Even the non-blocking surrounding city snapshot finishes at **4,998 ms** uncompressed on `vite preview`; on Cloudflare Workers static assets with Brotli/gzip compression, `site-buildings.geojson` shrinks from 4.46 MB raw to **978 KB gzip** (~1.1 s transfer at 10 Mbit/s).

### Bundle & static payload inventory

| Asset | Raw size | Gzip size | Loaded |
| --- | --- | --- | --- |
| `dist/assets/index-*.js` | 641.4 KB | 196.6 KB | Initial (rail + results first) |
| `dist/assets/index-*.css` | 91.7 KB | 23.2 KB | Initial |
| `dist/assets/evaluate.worker-*.js` | 183.7 KB | — | Web Worker (PK-93, off main thread) |
| `dist/assets/maplibre-*.js` | 1,699.8 KB | 456.9 KB | Lazy chunk (after rail renders) |
| `dist/assets/maplibre-gl-worker-*.js` | 524.0 KB | — | MapLibre worker |
| `public/data/site-buildings.geojson` | 4,455.8 KB | 977.6 KB | Non-blocking background city |
| `public/data/site-roads.geojson` | 680.3 KB | 126.6 KB | Non-blocking background city |
| `public/data/zones-2556.geojson` | 2,927.6 KB | 1,030.3 KB | Lazy (only when a plot is drawn) |
| `public/data/stations-500m.geojson` | 819.0 KB | 310.8 KB | Lazy (only when a plot is drawn) |
| `public/data/vacant-lots.geojson` | 24.5 KB | 5.9 KB | Lazy (empty lot finder) |

---

## 3. G11 / SC-005: Pure domain compute speed (`pnpm test:speed` & `pnpm bench`)

Run alone on an uncontested CPU (Node v26.13.1, Apple M4):

### `pnpm test:speed` (6/6 PASS)

| Case | p95 measured | Gate | Verdict |
| --- | --- | --- | --- |
| Benchmark plot, Recommend one (5 types) | **20.4 ms** | ≤ 50 ms | **PASS** |
| 100 corners, `office-retail` | **47.2 ms** | ≤ 150 ms (3× CI headroom) | **PASS** |
| 100 corners, `condo` | **21.5 ms** | ≤ 150 ms | **PASS** |
| 100 corners, `hotel-retail` | **53.1 ms** | ≤ 150 ms | **PASS** |
| 100 corners, `retail-leisure` | **31.9 ms** | ≤ 150 ms | **PASS** |
| 100 corners, `mixed` | **34.4 ms** | ≤ 150 ms | **PASS** |

### `pnpm bench` (Vitest bench)

| Case | Mean | p75 | p99 | Samples |
| --- | --- | --- | --- | --- |
| 100 corners, `condo` | 25.4 ms | 26.1 ms | 28.1 ms | 40 |
| Benchmark plot, `recommend` (5 types) | 27.3 ms | 27.7 ms | 32.4 ms | 37 |
| 100 corners, `retail-leisure` | 31.4 ms | 32.6 ms | 33.8 ms | 32 |
| 100 corners, `mixed` | 37.1 ms | 38.5 ms | 40.2 ms | 27 |
| 100 corners, `hotel-retail` | 54.9 ms | 55.8 ms | 63.3 ms | 20 |
| 100 corners, `office-retail` | 56.5 ms | 57.2 ms | 59.2 ms | 20 |

In the browser, evaluation runs off the main thread in `evaluate.worker.ts` (PK-93), so even a 100-corner jagged plot never blocks UI interaction or animation frames.
