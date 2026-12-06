# Phase 0 Research: Bangkok Plot Feasibility Tool

> Builds on `docs/research/tech/TECH_RESEARCH.md` (Stage 2 verdict, user-confirmed). This file
> resolves only what Stage 2 left open, plus the design-generation method. Each item uses the
> format Decision / Rationale / Alternatives. "(assumption)" means a labelled modelling default,
> not a law (Constitution II). Law values cite `docs/research/domain/sources/*`.
> Researched 2026-12-05: Context7 (zustand, valibot, Cloudflare Workers), npm registry,
> `clipper2-ts@3.0.0` type declarations inspected directly.

## R1. UI framework and state

- **Decision:** React 19.3 + zustand 5.1 (vanilla `createStore` from `zustand/vanilla`, bound to
  React with `useStore`; selectors returning arrays/objects wrapped in `useShallow`).
- **Rationale:** The map layer (MapLibre and its drawing, Three) must read and write the same scenario
  outside React; a zustand vanilla store has `getState/setState/subscribe` usable from both
  sides (verified, Context7 `/pmndrs/zustand`). React is the most familiar target for agents and
  testing tools. The UI is mostly forms and tables; React's ~60 kB gz is small next to MapLibre,
  which loads lazily after the first result anyway.
- **Alternatives:** Preact (smaller, but compat edge cases with libraries); SolidJS (fine-grained
  speed not needed: our hot path is the pure maths, not rendering); vanilla DOM (too much
  hand-written UI code for 48 h).

## R2. Runtime validation of the share link and data files

- **Decision:** Valibot 1.6 (`v.object`, `v.pipe`, `v.minValue/maxValue`, `v.minLength/maxLength`,
  `v.safeParse`, `v.InferOutput`; verified Context7 `/open-circle/valibot`).
- **Rationale:** Tree-shakable function API keeps the first-load bundle small (SC-007); one schema
  gives both the runtime check and the TypeScript type.
- **Alternatives:** Zod 4.6 (bigger default bundle; `zod/mini` closes the gap but adds a
  second API style); hand-written guards (error-prone for nested link data).

## R3. Hosting fallback mode (amends Stage 2 §1)

- **Decision:** Cloudflare Workers static assets with `not_found_handling: "none"` (the default),
  no Worker script. Scenario state lives in the URL **fragment** (`#s=…`), so there are no client
  routes.
- **Rationale:** With `"single-page-application"` an unknown path returns `index.html` with
  `200 OK`, so a mistyped data path looks like success (Stage 2 §7.2-5). The default returns a
  real `404` (verified, Context7 Cloudflare Workers docs). Fragments never reach the server, so
  shared links also leak nothing to logs.
- **Alternatives:** SPA mode + content-type checks (works, but keeps a trap we don't need).

## R4. Low-rise setbacks (when MR 33 does not apply)

- **Decision:** per-edge offsets, largest applicable value per edge (strictest wins):
  - **Frontage edge** (BMA ข้อ 50): road < 10 m → 6 m from the **centreline** (= 6 − W/2 from
    the plot edge); road 10–20 m → W ÷ 10 from the road boundary; road > 20 m → 2 m. The 6 m
    centreline rule covers buildings over 2 storeys or 8 m and commercial or public buildings,
    which is every building type in scope; the weaker 3 m rule for roads < 6 m never governs.
    *(Corrected in PK-37 Stage 9 review: an earlier draft applied 3 − W/2 to roads < 6 m.)*
  - **Other edges** (BMA ข้อ 54): 3 m, i.e. we assume openings face every neighbour and the
    building is taller than 9 m (assumption: concept massings have windows on all sides). The
    2 m variant (≤ 9 m) is not offered: stricter value applied, shown as a "To settle" note.
  - **Floor:** ≥ 1 m (≤ 15 m tall) / ≥ 2 m (> 15 m) clear space (BMA ข้อ 55), never binding
    once the above apply, but kept in the rule data for the checklist.
- **Rationale:** All three clauses are archived with Thai text (`sources/06`, lines 21–26).
- **Alternatives:** 2 m neighbour offset for low buildings (rejected: needs a window-free-wall
  assumption a concept massing cannot promise).

## R5. Right-of-way prefill when no researched value exists

- **Decision (assumption):** `W ≈ round(lanes × 3.5 m + 2 × 3.0 m)` from official BMA `RC_LANE`
  (or OSM `lanes`), labelled "Estimate from N lanes, confirm", and the user must confirm before
  results show (FR-007). Presets carry researched values (Ratchadamri 30 m). No lane data → the
  field is empty and required.
- **Rationale:** Stage 2 found no usable right-of-way in any map source; a lane-based estimate is
  transparent and editable.
- **Alternatives:** no prefill at all (worse first use, SC-010).

## R6. Neighbour building heights (FR-041)

- **Decision (assumption):** height = storeys × 3.5 m. Storeys from BMA `BL_NSTOREY` (1–150 valid)
  → `height_source: "bma"`; else OSM `height` (m) or `building:levels` → `"osm"`; else 3 storeys
  → `"estimate"`. The counter shows "measured" = bma + osm vs "estimated".
- **Rationale:** `BL_HEIGHT` is always 0 (Stage 2 §3.6); 3.5 m is a mid value between
  residential (≈3 m) and commercial (≈4 m) storeys; neighbours are visual context only and never
  feed a rule.
- **Alternatives:** per-type storey heights (more precision than context buildings need).

## R7. How the three designs are generated (FR-030, FR-031, FR-031a)

All three typologies share four pure primitives, all in local metres on the inset polygon `P`:

1. `strip(P, d0, d1)`: the part of `P` whose signed distance `d` from the frontage line lies in
   `[d0, d1]` (Clipper2 `intersectD` with a long rectangle parallel to the frontage).
2. `shrinkToArea(P, A)`: uniform inward offset found by bisection so the area is ≤ `A`.
3. `maxTop(F)`: the height-plane limit over a footprint `F` = `2 × (min d over F's vertices + W)`
   (plane is linear, so the minimum is at a vertex), also capped by the class cap (< 23 m low).
4. `stack(floors)`: basements → podium (retail/parking) → primary use, each with its use's
   floor-to-floor height; total floor area is **defined** as the sum of floors (SC-003 by
   construction).

Ground footprint limit: `Fmax = min(area(P), plotArea − requiredOpenSpace)` where
`requiredOpenSpace = max(OSR × GFA, landOpen% × plotArea)` (3 % of GFA in พ.5; 30 %/10 % of land per
MR 33 ข้อ 6 / BMA ข้อ 52). Because OSR depends on GFA, the generator iterates (see R8).

| Typology | Footprint rule | Notes |
|---|---|---|
| **Slab** | `strip(P, d*, d* + depth)`, `depth` = 20 m (assumption), `d*` chosen from a small grid (front → back) to maximise floor area | One bar parallel to the road; height limited at its road-side edge |
| **Podium + tower** | Podium = `shrinkToArea(P, Fmax)`; tower = `shrinkToArea(strip(P, dT, ∞), plate)` with `plate` ≤ 40 % of `area(P)` (assumption), `dT` chosen to maximise floor area | Tower sits toward the back where the plane is highest |
| **Stepped terraces** | Floor k uses `strip(P, d_k, ∞)` with `d_k = top_k / 2 − W` (the plane solved for distance), each trimmed to `Fmax` | Hugs the sloped envelope; floor plates shrink as they rise |

Each typology adds floors until the next floor would exceed the **governing cap** (lowest of:
FAR × plot, MR 33 road cap, use-in-zone caps (R9), class caps) or the height limit. The top floor
may be a partial plate (`shrinkToArea`) so total floor area lands on the cap where geometry allows.

**Class before size** (Stage 2 §7.1-C): each typology runs twice, **high** (6 m all round,
only if MR 33 road + frontage tests pass) and **low** (R4 setbacks, top < 23 m and GFA
< 10,000 m²). Keep the variant with more legal floor area; the 3D view draws that variant's
envelope. A typology with no valid variant is listed as failing with its reason (FR-036).

- **Alternatives:** largest inscribed rectangle search (non-convex plots make it slow and
  fragile); generic optimiser (non-deterministic, hard to test).

## R8. Parking ↔ floor area fixed point (FR-016, FR-031a)

- **Decision:** iterate at most 8 times: allocate primary floors → count units/rooms → required
  spaces (ข้อ 84 per use, ข้อ 85 rounding, ข้อ 84(16) large-building max) → fill basement levels
  (footprint = `P`, MR 33 6 m applies below ground) → put the remainder on above-ground parking
  floors, which take floor area from the cap → recompute. Stop when the space count repeats; if
  it oscillates, take the larger parking count (stricter). Deterministic, no randomness.
- **Rationale:** parking area counts toward GFA (spec Assumptions), so it competes with primary
  use; the count is monotone enough that 2–4 rounds converge in practice. Tested with
  fast-check for "parking provided ≥ required" in every passing design.
- **Alternatives:** closed-form solve (breaks on per-use step rates such as hotels).

## R9. Use-in-zone tests as caps, not just verdicts (FR-015)

- **Decision:** when a พ.5 use test fails (no station within 500 m), the generator caps that use:
  hotel ≤ 80 rooms if road < 12 m; retail ≤ 10,000 m² if road < 16 m; office ≤ 10,000 m² if
  road < 12 m (ข้อ 22, `sources/03` line 53). The checklist row reads Pass with "capped by ข้อ 22".
- **Rationale:** FR-030 asks for the most *legal* floor area; "Recommend one" (FR-037) is only
  meaningful if each type's result is already legal.
- **Alternatives:** generate unconstrained then show Fail (makes every narrow-road case look
  broken and inflates the recommendation).

## R10. Live update cadence and Web Worker

- **Decision:** compute on the main thread, coalesced to one `evaluate()` per animation frame;
  memoise by scenario key. Move to a Web Worker only if Stage 2 kill criterion #5 fires
  (compute p95 > 50 ms).
- **Rationale:** pure maths on < 100-corner polygons; a worker adds message-copy latency and code.

## R11. Coordinate handling

- **Decision:** the domain works in local metres (x east, y north) about the plot centroid via an
  equirectangular projection (`x = R·Δλ·cos φ0`, `y = R·Δφ`). Corners are re-ordered
  counter-clockwise on entry. The map shell converts back with MapLibre
  `MercatorCoordinate.fromLngLat(origin)` + `meterInMercatorCoordinateUnits()` for the Three
  layer.
- **Rationale:** distortion at plot scale is well under 0.1 %; all law distances are in metres.

## R12. Verified library API notes

| Library | Fact used | Source |
|---|---|---|
| clipper2-ts 3.0.0 | `inflatePathsD(paths, delta, JoinType, EndType, miterLimit?, precision?)`, `unionD`, `differenceD`, `intersectD`, `areaD`; `EndType.Square = 3`, `JoinType.Miter = 0` (camelCase, not C#'s `InflatePaths`) | package `dist/Clipper.d.ts`, `dist/Offset.d.ts` |
| zustand 5 | `createStore` from `zustand/vanilla`; `useShallow` from `zustand/shallow` for tuple selectors | Context7 `/pmndrs/zustand` |
| valibot 1.6 | `v.pipe(v.array(...), v.minLength(n), v.maxLength(m))`, `v.InferOutput` | Context7 `/open-circle/valibot` |
| Cloudflare static assets | `not_found_handling` default `"none"` → 404 | Context7 Workers docs |
