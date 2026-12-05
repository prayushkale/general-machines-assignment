# Reason brief: stress-test the Stage 2 stack verdict

Run: `/autoresearch reason --domain software --mode convergent --judges 3 Iterations: 3` (2026-12-05).
Every agent in this run starts cold and receives ONLY this brief plus the files it names.

## Task

Stress-test the stack verdict in `docs/research/tech/TECH_RESEARCH.md` (§1–§6) against
`specs/001-plot-feasibility-tool/spec.md` and `.specify/memory/constitution.md`.
The deliverable is a **replacement for §7 "Adversarial verdict"** of TECH_RESEARCH.md:
a markdown section that starts with the heading `## 7. Adversarial verdict`.

### Attack these choices
1. MapLibre GL JS 6 + Three.js r187 in a MapLibre custom layer (one WebGL2 context, shared depth).
2. The pre-built OpenStreetMap site data file (buildings/roads/stations for zone พ.5 + 500 m border, ~14k buildings, est. 1–2 MB compressed GeoJSON).
3. Zone boundaries via our own GitHub Actions fetch from the BMA ArcGIS service, with the KNS.MAP copy as backup.
4. The "exact" tilted-plane envelope (§5: inset by Clipper2, roof = plane `h = 2 × (d + W)`, earcut + lift vertices).
5. Cloudflare Workers static-asset hosting.
6. TypeScript pinned to 6.0.3.

### Focus
- SC-007: first-time visitor sees the default preset's results in ≤ 5 s on normal broadband.
- SC-006: ≥ 30 fps orbiting with the real site loaded, on a laptop with integrated graphics.
- SC-005 / Constitution III: every input change updates everything within ~0.1 s.
- Plots drawn **outside** the pre-built data area (anywhere in Bangkok, or beyond).
- Reviewers actively trying to break the tool (SC-008, FR-054: never crash, never blank, never stale-as-current).

## Constraints on the deliverable
- Docs only: no code blocks with implementation code. Short config names or API names in backticks are fine.
- ≤ 1,300 words. Plain English, short sentences; the reader is learning these concepts, so give a one-clause meaning for any technical term a beginner would not know.
- It may keep the verdict, change it to "GO with changes", or call for a swap — but every change must be justified against a spec/constitution clause. Changes to §1–§6 are listed as recommendations ("amend §x"), not silently assumed.
- Each attack needs: the attack, why it matters (cite SC/FR/principle), the mitigation, an **early proof** (what test/measurement proves it, and in which build stage), and residual risk. A **kill criterion** (the measured result that would trigger the fallback) is required for the performance items.
- 48-hour build (deadline 2026-12-07T13:43Z, roughly 1.5 days of build left). Mitigations must be cheap. Prefer one strong fix over five weak ones.

## Fact rules (hard)
- Do not invent library behaviour, limits or numbers. If you assert a fact about MapLibre, Three.js, Cloudflare, GitHub Actions, TypeScript, OSM, etc. that is not already in TECH_RESEARCH.md, either verify it (Context7 MCP `resolve-library-id` → `query-docs`, or web search; at most ~5 lookups per agent) and cite the source briefly, or mark it **(unverified)**.
- Numbers already measured in TECH_RESEARCH.md (Overpass timings, 426 buildings / 33 % with heights, 0/75 road widths, BMA server resets, zone extent 10.6 km²) may be reused.
- Do not open other candidates' public repositories for this assignment.

## Addendum (added mid-round 1, 2026-12-05 ~16:30 UTC)
TECH_RESEARCH.md was updated during this run (new §3.6; §1 rows for site data and zones changed;
§3.3 marked superseded). Attack the stack **as it now stands in §1/§3.6**:
- Attack 2 now means: a pre-built static snapshot whose buildings come from the **official BMA building
  survey** (`Landuse_Building`, storeys, 2019 update) with OSM filling gaps, OSM roads, and official
  BMA 500 m station buffers, covering พ.5 + 500 m.
- Attack 3 now means: zones from the **official BMA CityPlan GIS** layer, snapshotted once by a script
  run from a Thai IP (the server answers only Thai IPs) and committed with sha256; KNS.MAP kept as a
  cross-check/backup. The GitHub Actions fetch is the superseded plan; a candidate may say whether it
  is still worth anything, but must not treat it as the chosen design.
