# Buildable Bangkok

> **Interactive 3D plot feasibility & Thai zoning tool for Bangkok.** Draw any plot on the real city, pick the road it faces and a building type, and see the cited Thai legal limits, the exact carved 3D allowed envelope, and three concept designs with pass/fail checklists — updating live with no reload.

- **Live App:** https://buildable-bangkok.prayushkale.workers.dev
- **Linear Project Board (public read-only Kanban & Flow):** https://buildable-bangkok-board.prayushkale.workers.dev

Built for the **General Machines · Founding Team Engineer (Generalist)** 48-hour assignment (modeled on [Silicon Bricks](https://siliconbricks.co)' Bangkok plot-feasibility workflow).

---

## What it does

- **Cited Bangkok zoning rules (strictest-wins):** Covers core commercial zone **พ.5** (*Bangkok Comprehensive Plan B.E. 2556*, FAR 10:1, OSR 3 %) and high-density residential zone **ย.10** (ข้อ 17, FAR 8:1, OSR 4 %) alongside **Ministerial Regulation No. 33 (B.E. 2535)**, **MR 55**, **BMA Building Control Ordinance B.E. 2544**, **Building Control Act B.E. 2522 (ss. 9–10)**, and **MoNRE EIA Notifications (B.E. 2566 / 2568)**.
- **Traceable to primary law:** Every limit links to its plain-English rule, verbatim Thai clause (`ข้อ`), **29 boxed Royal Gazette evidence crops**, and a bilingual Thai + English **Sources** drawer.
- **Exact carved 3D envelope on the real city:** Per-edge setbacks (`clipper2-ts`) + exact 2:1 sloped sky-plane from the opposite road edge (`earcut` + analytical roof lift) rendered via a **Three.js custom layer inside MapLibre GL JS 6** sharing one WebGL2 depth buffer with real surrounding Bangkok buildings (**official BMA CityPlan GIS** `Landuse_Building` storeys merged with OSM, reporting measured vs estimated counts).
- **Any plot shape, live:** Draw arbitrary polygons (3-click parallelogram completion, mid-edge corner insertion, snapping, undo/redo), browse 66 OSM possibly-vacant lots in พ.5, toggle **Esri Satellite** imagery, explore **Street-level walk mode**, and share exact scenarios via `#s=` URLs.
- **Three concept designs + 4-state checklist:** Generates **Slab**, **Podium + tower**, and **Stepped terraces** (basement-first parking, split transition levels so nothing overhangs or overshoots) with **Recommend one** comparison, four-state verdicts (`Pass`, `Fail` with numeric gap, `To settle`, `Checked later, on drawings`), and **CSV export** (Thai + English clauses).
- **Optional server-side AI (`/api/ai`):** Cloudflare Worker endpoints for **Ask ✦** (plot-grounded Q&A) and **Describe it in words** (natural-language plot settings), rate-limited per IPv6-/64 and globally. Core feasibility runs 100 % client-side without an API key.

*Early concept feasibility check only — not legal advice.*

---

## Architecture

```text
src/
├── domain/        # Pure TypeScript zoning, setbacks, 3D envelope, parking, massing & checklist
│                  # (ESLint-enforced zero DOM / React / MapLibre / Three.js imports)
├── workers/       # Off-thread Web Worker (evaluate.worker.ts) so 100-corner plots never block UI
├── data/          # Official BMA + OSM site snapshots (sha256 manifest), presets, clauses, vacant lots
├── map/           # MapLibre GL JS 6 + Three.js depth-shared custom layer, draw/edit, walk mode, satellite
├── state/         # Zustand store, undo/redo history, localStorage session + #s= share-link codec
├── audio/         # Optional Web Speech narration + synthesized Web Audio cues (muted by default)
└── ui/            # React 19 interface, drawers (Rule, Checklist, Sources, Ask, Assumptions), WCAG AA
worker/            # Cloudflare Worker (/api/ai & /api/ai/parse) + rate limiting
public/
├── data/          # Pre-built BMA + OSM GeoJSON snapshots + sha256 manifest
├── evidence/      # 29 boxed Royal Gazette clause evidence crops (.webp)
└── sources/       # Archived primary Thai PDFs (Gazette / ASA / MoNRE)
docs/              # Primary legal research, ADRs, DESIGN.md, PERF_RESULTS.md, AI_USAGE.md, ASSUMPTIONS.md
```

### Measured performance ([`docs/research/tech/PERF_RESULTS.md`](docs/research/tech/PERF_RESULTS.md))
- **3D orbit (V9, 10 s with real city loaded):** `60.0 fps` mean, `16.7 ms` p95 frame time (≤ 33.3 ms budget).
- **Throttled cold load (V10, 10 Mbit/s + 40 ms RTT):** `421 ms` median to default benchmark results (≤ 5 s budget), `1,714 ms` to 3D stage.
- **Pure domain compute (G11):** `20.4 ms` p95 for 5-type `recommend`; `21–53 ms` p95 per type on a 100-corner plot (runs off-thread in a Web Worker in the browser).

---

## Local development

**Requirements:** Node `>= 26`, `pnpm` (`11.x`).

```bash
pnpm install --frozen-lockfile
pnpm dev          # http://localhost:5173 (core app runs without any API keys)
```

### Optional local keys (never committed)
- **Satellite imagery (Esri):** add `VITE_ESRI_KEY=...` to `.env.local` (see [`docs/guides/esri-api-key.md`](docs/guides/esri-api-key.md)).
- **AI features (`Ask ✦` & `Describe it in words`):** add `ANTHROPIC_API_KEY=...` to `.dev.vars` (see [`docs/guides/anthropic-api-key.md`](docs/guides/anthropic-api-key.md)) and run:
  ```bash
  pnpm preview:cf   # builds dist/ and runs wrangler dev with /api/ai enabled
  ```

### Verification commands

```bash
pnpm typecheck    # TypeScript 6 check (app + worker)
pnpm lint         # ESLint incl. ADR-003 pure-domain boundary check
pnpm test         # 1,862 unit, property (fast-check), schema & worker tests
pnpm test:speed   # G11 compute latency gate
pnpm e2e          # Playwright E2E + WCAG AA axe-core + break suite
pnpm build        # Production build to dist/
```

---

## Deployment (Cloudflare Workers)

The app is static assets plus one small Worker for `/api/ai` (`wrangler.jsonc`), served at https://buildable-bangkok.prayushkale.workers.dev.

- **Automatic on merge:** every push to `main` runs `.github/workflows/deploy.yml` (build with `vite build`, then `wrangler deploy`). This was an explicit owner decision on 2026-12-07 (PK-107). Typecheck, lint and tests run locally before each merge, not in that workflow.
- **Redeploy by hand:** GitHub → **Actions** → **Deploy to Cloudflare** → **Run workflow** (branch `main`).
- **From this machine:** `pnpm run deploy` asks you to type `DEPLOY` first. Note that `pnpm deploy` (without `run`) is pnpm's own unrelated command.
- **Secrets:** `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are in the `production` GitHub Environment. `VITE_ESRI_KEY` and `VITE_GOOGLE_MAPS_KEY` are public, referrer-locked repository secrets. `ANTHROPIC_API_KEY` is a Worker secret (`wrangler secret put ANTHROPIC_API_KEY`). If it is unset, the app hides the AI features.

---

## Documentation & Provenance

- **Research index (start here):** [`docs/research/INDEX.md`](docs/research/INDEX.md)

- **Assignment brief (redacted):** [`docs/research/domain/sources/01-assignment-brief.md`](docs/research/domain/sources/01-assignment-brief.md)
- **Legal sources & provenance (with sha256):** [`docs/research/domain/SOURCES.md`](docs/research/domain/SOURCES.md) · [`docs/research/domain/DOMAIN_PRIMER.md`](docs/research/domain/DOMAIN_PRIMER.md)
- **Technical research & adversarial stack review:** [`docs/research/tech/TECH_RESEARCH.md`](docs/research/tech/TECH_RESEARCH.md)
- **Architecture Decision Records (ADRs 001–007):** [`docs/adr/`](docs/adr/)
- **Design system ("Carved Air"):** [`DESIGN.md`](DESIGN.md)
- **Engineering & AI audit trail:** [`AI_USAGE.md`](AI_USAGE.md) · [`docs/ASSUMPTIONS.md`](docs/ASSUMPTIONS.md)
