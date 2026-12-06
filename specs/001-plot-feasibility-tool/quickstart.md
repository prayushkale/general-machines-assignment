# Quickstart & Validation Guide

How to prove the feature works end to end. Commands are created in Stage 6 (Story 0) and copied
into `CLAUDE.md` §7 then; they are listed here as the contract Story 0 must satisfy.

## Prerequisites

- Node.js 26 LTS ("Lithium", local v26.13.1), pnpm 11 (local 11.15.0; pinned via `packageManager`).
- A desktop Chrome with WebGL2 (`chrome://gpu` shows "WebGL2: Hardware accelerated").
- Data snapshot only: a Thai-IP connection (VPN) to reach `cityplangis.bangkok.go.th`.

## Commands (to exist after Story 0)

| Purpose | Command | Pass condition |
|---|---|---|
| Install | `pnpm install --frozen-lockfile` | exit 0 |
| Dev server | `pnpm dev` | app at `http://localhost:5173` |
| Typecheck | `pnpm typecheck` (`tsc --noEmit`) | 0 errors |
| Lint (incl. domain boundary) | `pnpm lint` | 0 errors |
| Unit + property tests | `pnpm test` (Vitest) | all green, incl. contract guarantees G1–G10 |
| Compute benchmark | `pnpm bench` | G11: p95 ≤ 50 ms |
| E2E | `pnpm e2e` (Playwright against `vite preview`) | all green |
| Data snapshot (manual, Thai IP) | `pnpm snapshot` | writes `public/data/*` + `manifest.json` |
| Local Cloudflare preview | `pnpm preview:cf` (`wrangler dev`) | serves `dist/`; unknown path → 404 |
| Deploy | `pnpm run deploy` (not `pnpm deploy`, which is a pnpm built-in) | **only after explicit human confirmation** (constitution); the script asks you to type DEPLOY |

## Validation scenarios

| # | Scenario | Steps | Expected | Proves |
|---|---|---|---|---|
| V1 | Benchmark | Open app (default = Ratchadamri preset) | 64,000 m² max GFA, ≥ 1,920 m² open space, ≥ 960 m² permeable, 6 m setback, 72 m at street line; 3 designs | SC-001, US1-3 |
| V2 | Road steps | V1, set road 30 → 12 → 8 | 64,000 → 30,000 (MR 33 ข้อ 2 governing) → no design ≥ 23 m or ≥ 10,000 m²; no reload; camera unchanged | SC-002, US3-1/2/6 |
| V3 | Draw | Search "Silom", click the 6 corners of an L-shape, confirm | Area in m² + rai-ngan-wah; zone detected; frontage suggested; envelope follows the L | US1-1/2/5 |
| V4 | Rule drawer | Open the FAR row | Plain English, ข้อ 22 para 3(1), Thai sentence, link to archived page | SC-009, US1-4 |
| V5 | Types | Cycle all 6 types incl. "Recommend one" | Land open 30 % for condo vs 10 % others; recommendation names a type, one sentence, no money | US3-3/4 |
| V6 | Share | Change 4 inputs, copy link, open in a fresh profile | Same outputs | US4-1 |
| V7 | Bad link | Open `/#s=garbage` | "Link could not be read" + default preset | US4-2 |
| V8 | Break suite | Crossing edges, 2 corners, tiny plot, road blank, efficiency 0, outside Bangkok, WebGL lost | Each shows its stated message; results never blank | SC-008 |
| V9 | Smooth | Orbit 10 s with site loaded | p95 frame ≤ 33.3 ms; renderer string recorded | SC-006 |
| V10 | Fast start | Cold load on preview deploy, 10 Mbit/s + 40 ms, 5 runs | median results visible ≤ 5 s | SC-007 |

See `contracts/domain-api.md` (G1–G11) for the unit-level guarantees behind V1, V2 and V8.
