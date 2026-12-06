# Implementation Plan: Bangkok Plot Feasibility Tool

**Branch**: `001-plot-feasibility-tool` (feature id; code lands on per-ticket branches from Stage 6) | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

**Input**: `specs/001-plot-feasibility-tool/spec.md`, constitution v1.0.0, `docs/research/tech/TECH_RESEARCH.md` (Stage 2 verdict).

**Linear**: PK-32 · ADRs: [`docs/adr/`](../../docs/adr/)

## Summary

A browser-only app: the user draws a Bangkok plot on a map, picks the road edge and a building
type, and sees the cited rules, the 3D allowed space (envelope) and three concept designs with
checklists, on the real surrounding city. Everything legal and geometric is one **pure,
deterministic TypeScript function** (`evaluate(input) → Evaluation`) that runs in the browser in
milliseconds. A thin **shell** around it (React UI, MapLibre + Three.js map, a zustand store, static
data loaders) handles input and output. There is no backend: a static site on Cloudflare Workers
serves the app and committed data snapshots.

## Technical Context

**Language/Version**: TypeScript 6.0.3 (pinned, Stage 2 §4.2), ES2023 target, ESM only. `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, `isolatedModules`.

**Primary Dependencies**: React 19.3 + react-dom; zustand 5.1 (vanilla store); MapLibre GL JS 6.21; three 0.187; plot drawing in-house on MapLibre (no Terra Draw: ADR-002 amendment, 2026-12-06); clipper2-ts 3.0; earcut 3.2; valibot 1.6. Build: Vite 8.4. Styling: CSS Modules + CSS custom properties from `DESIGN.md` (no CSS framework; tokens set in Stage 4a).

**Storage**: None at runtime. State = the URL fragment (`contracts/scenario-link.md`). Static data snapshots in `public/data/` (`contracts/site-data.md`).

**Testing**: Vitest 5.1 (unit, node environment for `src/domain`), fast-check 4.11 (property tests), `vitest bench` (compute budget), Playwright 1.65 (e2e on Chromium against `vite preview`).

**Target Platform**: Desktop Chrome/Edge/Firefox/Safari with WebGL2. Phones are not a target (spec Assumptions). Hosted on Cloudflare Workers static assets (no Worker script).

**Project Type**: Single-page web app (client only) + offline data-snapshot scripts.

**Performance Goals**: update ≤ ~100 ms after any input (compute ≤ 50 ms p95 + one frame); orbit ≥ 30 fps (p95 frame ≤ 33.3 ms); first result ≤ 5 s cold.

**Constraints**: no runtime calls to BMA/Overpass (Thai-IP only, slow); no secrets in the client; no money figures; English UI; strictest rule wins; never blank or crash.

**Scale/Scope**: 1 zone (พ.5) + ย.10 stretch; ~25 rule rows; 3 typologies × 5 building types; ≤ 100-corner plots; site data ~10–30k buildings (≤ 2.5 MB gz initial file, Stage 2 kill line).

**Remote compute offload**: **None** (`compute_profile` all false). All geometry is procedural in the browser; no Modal, Agent 37, fal.ai or forma. The only offline job is the data snapshot, run once on a laptop with a Thai VPN.

## Constitution Check

*GATE: checked before Phase 0 and re-checked after Phase 1 design.*

| Principle | How this plan meets it | Pre | Post |
|---|---|---|---|
| I. Law-traceable rules | Rules are typed data in `src/domain/rules/data/*.ts` with `Citation[]`; `SOURCES` registry mirrors `SOURCES.md`; test G9 fails the build on any uncited row; low-rise setbacks and use tests now cited (research R4, R9) | ✅ | ✅ |
| II. Strictest wins, uncertainty shown | Per-edge max offset; governing cap = min over all caps with its rule id; verdict enum of 4; G10 "no unchecked Pass"; assumptions object visible + editable; disclaimer component always mounted | ✅ | ✅ |
| III. Live, accurate geometry | Exact plane envelope (ADR-005); floors define total (G3); passing ⇒ inside (G4, G5); per-frame evaluate; invalid → coded issue + last valid kept, marked out of date | ✅ | ✅ |
| IV. Test-first | Domain is pure → every rule unit-testable; contract guarantees G1–G11 are written RED first in Stories 1–3; e2e per user flow (quickstart V1–V10) | ✅ | ✅ |
| V. Strict typing & simplicity | TS strict + extra flags; `typescript-eslint` `strictTypeChecked`; no Worker/backend/CSS framework until a measured need; glossary names in types | ✅ | ✅ |
| VI. Small, traceable delivery | Story-per-ticket structure follows folders below; no code in this stage | ✅ | ✅ |
| VII. AI usage trail | Library facts verified via Context7/npm and noted in research R12 | ✅ | ✅ |

No violations → Complexity Tracking is empty.

## Architecture

```text
            ┌──────────────────────── Shell (I/O, side effects) ────────────────────────┐
 URL #s= ──▶│ state/  zustand store: Scenario + UI state  ◀── ui/ (React panels, forms)  │
            │   │  subscribe (rAF-coalesced)                     ▲                        │
            │   ▼                                               │ Evaluation             │
            │ evaluate(input) ─────────── pure ───────────▶ Evaluation ─▶ map/ (MapLibre, │
            │   ▲ ZoneRules, presets                                     drawing, Three) │
            │ data/ loaders (fetch + Valibot) ◀── public/data/*.geojson (static, CDN)    │
            └────────────────────────────────────────────────────────────────────────────┘
                             src/domain/ = no imports from the shell, no DOM, no I/O
```

### Pure deterministic domain boundary (ADR-003)

- `src/domain/**` may import only: other `src/domain` files, `clipper2-ts`, `earcut`, `valibot`.
- Enforced by ESLint `no-restricted-imports` (forbids `react*`, `maplibre-gl`, `three`,
  `terra-draw*`, `zustand*`, `src/{ui,map,state,data}/**`) and `no-restricted-globals` /
  `no-restricted-properties` (forbids `window`, `document`, `fetch`, `localStorage`,
  `Math.random`, `Date.now`, `new Date`). Domain tests run in Vitest's `node` environment, so an
  accidental DOM use fails.
- Each rule function returns its value **and** the rule id that produced it, so the UI can show
  "governed by" and the checklist can cite without lookups.

### Error-handling strategy

| Layer | Failure | Behaviour |
|---|---|---|
| Domain | invalid plot / missing road / out-of-range assumption | `{ status: "invalid", issues }`, never throws; shell keeps last valid result, marked "out of date" |
| Domain | no buildable area / typology can't fit | `status: "ok"` with notice / `feasible: false` + `failReason` |
| Link | unreadable / tampered | default preset + notice (`contracts/scenario-link.md`) |
| Data | fetch 404, bad JSON, schema fail, outside extent | plain ground + "surrounding city could not load"; results unaffected |
| Map | no WebGL2 (`GPUInitializationError`), context lost | map panel shows a message; results panel unaffected (separate React error boundaries) |
| Search | Photon down / rate-limited | inline "search unavailable, use a preset or pan the map" |
| Unknown | any thrown error in a panel | that panel's error boundary shows a reset button; other panels keep working |

### Auth / rate limits

No accounts, no API, no secrets in the bundle. The only third-party runtime calls are basemap tiles (OpenFreeMap) and place search (Photon, debounced 300 ms, min 3 characters, fair-use). Both degrade gracefully.

## Project Structure

### Documentation (this feature)

```text
specs/001-plot-feasibility-tool/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/  domain-api.md · scenario-link.md · site-data.md
└── tasks.md    (Stage 5)
docs/adr/       001–005 (this stage)
```

### Source Code (repository root)

```text
src/
├── domain/                      # PURE. No DOM, no I/O, no clock, no randomness.
│   ├── geometry/                # projection.ts, polygon.ts (CCW, simple?, area), setback.ts,
│   │                            # skyPlane.ts, envelope.ts, envelopeMesh.ts (earcut), strip.ts
│   ├── rules/
│   │   ├── sources.ts           # SourceDoc registry (mirrors SOURCES.md)
│   │   ├── types.ts             # Rule, Citation, ZoneRules, UseTest
│   │   ├── data/pa5.ts          # พ.5 + national/BMA rules, all cited
│   │   ├── data/ya10.ts         # stretch (US6)
│   │   ├── limits.ts            # governing caps, class tests, road tests
│   │   └── parking.ts           # ข้อ 84/85/84(16)
│   ├── design/                  # slab.ts, podiumTower.ts, stepped.ts, stack.ts, solve.ts (R7/R8)
│   ├── checklist/               # verdicts per design
│   ├── scenario/                # Scenario type, defaults, Valibot schema, link codec
│   ├── recommend.ts
│   ├── evaluate.ts              # the single entry point
│   └── index.ts                 # public API = contracts/domain-api.md
├── data/                        # loaders: fetch + schema check for public/data/*
├── state/                       # zustand vanilla store, rAF scheduler, URL sync
├── map/                         # maplibre.ts, draw.ts (in-house drawing), siteLayers.ts,
│                                # threeLayer.ts (custom layer: envelope + designs)
├── ui/                          # React: App, panels (Inputs, Rules, Designs, Checklist,
│                                # Assumptions, Disclaimer), RuleDrawer, ErrorBoundary
├── styles/                      # tokens.css (from DESIGN.md), *.module.css
└── main.tsx                     # boot: results first, then lazy import('./map')
public/data/                     # snapshot output (contracts/site-data.md)
scripts/snapshot/                # Node scripts run by hand on a Thai IP
tests/
├── e2e/                         # Playwright specs, one per user flow + break suite
└── fixtures/                    # L-plot, presets, random-plot generators (shared)
# unit tests are co-located: src/domain/**/*.test.ts
wrangler.jsonc                   # assets only: directory ./dist, not_found_handling "none"
```

**Structure Decision**: single client project; `src/domain` is the testable core, everything
else is a thin shell. The map chunk (MapLibre + Three + the drawing) is code-split and loaded
after the first result renders (SC-007).

## Testing Strategy

| Level | Scope | Tool | When |
|---|---|---|---|
| Unit (example) | each rule, setback fixture, sky plane, parking rates, link codec | Vitest | RED before each GREEN (Principle IV) |
| Property | G3–G8 over presets × types + ≥ 20 random simple plots (fast-check generator of star-shaped and L-shaped polygons) | fast-check | Stories 1–3 |
| Benchmark | G11 compute p95 | `vitest bench` | Story 3, Stage 8 |
| Data | manifest sha256, schema of each `public/data` file, privacy (no forbidden fields) | Vitest | Story 0/1 |
| E2E | quickstart V1–V8 | Playwright (Chromium, headed GPU for V9) | each story's Stage 8 |
| Perf | V9 orbit p95, V10 cold load | Playwright + trace | Stage 8 / 14 |

CI (GitHub Actions): typecheck, lint, unit, e2e on PRs. Deploy is a separate `workflow_dispatch`
job behind a GitHub Environment approval (never automatic).

## Amendments to Stage 2 (recorded, not silent)

1. Hosting `not_found_handling` is `"none"` (404), not `"single-page-application"`: research R3.
2. Low-rise setbacks, right-of-way estimate and neighbour height rule are now fixed: R4–R6.

## Spec follow-ups (applied to spec.md in Stage 5 audit, 2026-12-06; see analysis.md)

From Stage 2 §7.5 item 3, plus this stage:
- Add edge-case wording for **no WebGL2** and **3D lost** ("Results still shown; 3D unavailable").
- Outside-Bangkok wording (no zone data at all, e.g. Chiang Mai).
- FR-052 assumptions list: add "road assumed straight" and "neighbour openings assumed on all sides (3 m)".
- FR-015: add the **office > 10,000 m² needs road ≥ 12 m** test (cited in ข้อ 22, missing from the FR text).

## Complexity Tracking

None: no constitution violations.
