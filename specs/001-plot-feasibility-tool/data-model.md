# Data Model: Bangkok Plot Feasibility Tool

All types live in `src/domain/` (pure TypeScript, no I/O). Units: metres, m², degrees for lng/lat.
Names follow the spec glossary (envelope, GFA, FAR, OSR, setback, right-of-way, sky plane).

## 1. Inputs

### Scenario (the full user input; serialised into the share link, see `contracts/scenario-link.md`)

| Field | Type | Validation | Source |
|---|---|---|---|
| `plot` | `LngLat[]` | 3–100 corners, simple (no crossing edges), area > 0 | FR-001 |
| `frontageEdge` | `number` | integer, `0 ≤ i < plot.length` (edge i = corner i → i+1) | FR-006 |
| `roadWidthM` | `number \| null` | integer 1–200; `null` blocks results ("required") | FR-007 |
| `roadWidthSource` | `"preset" \| "estimate" \| "user" \| "unset"` | shown next to the value; `"unset"`: no width yet (Stage 9) | FR-007 |
| `zoneOverride` | `ZoneCode \| null` | `null` = use detected zone | FR-005 |
| `nearStation` | `boolean` | default `false` (stricter) unless data prefills | FR-008 |
| `buildingType` | `BuildingType` | one of 6 | FR-031, US3 |
| `assumptions` | `Partial<Assumptions>` | only overrides are stored; each field range-checked | US3-5 |
| `selectedDesign` | `TypologyId` | `"slab" \| "podium-tower" \| "stepped"` | US2-5 |
| `showRemoved` | `boolean` | default `true`; view-only (not read by `evaluate`) | DESIGN §2 "Show what the law removes" |

`BuildingType` = `"office-retail" | "condo" | "hotel-retail" | "retail-leisure" | "mixed" | "recommend"`.

### Assumptions (editable modelling defaults; FR-052, Constitution II)

| Field | Default | Range | Label |
|---|---|---|---|
| `efficiency` | 0.75 | 0.40–0.95 | net ÷ gross floor area |
| `condoUnitM2` | 45 | 20–300 | average condo unit (gross of corridors excluded) |
| `hotelRoomM2` | 40 | 18–150 | average hotel room |
| `f2f.residential / hotel / office / retail / parking` | 3.2 / 3.2 / 4.0 / 4.5 / 3.0 | 2.5–8.0 | floor-to-floor height (m) |
| `podiumFloors` | 2 (0 for condo, office-retail keeps 2) | 0–6 | retail podium |
| `basementLevels` | 2 | 0–4 | basement parking levels |
| `parkingM2PerSpace` | 30 | 20–50 | stall + aisle share |
| `mixedSplit` | retail 20 / office 40 / residential 40 | integers summing to 100 | Mixed use only |

Fixed shape constants (shown in the assumptions list, not editable): slab depth 20 m, tower plate
≤ 40 % of buildable area, neighbour height 3.5 m per storey, unknown neighbour = 3 storeys,
right-of-way estimate `lanes × 3.5 + 6` m (see `research.md` R5–R7).

## 2. Rule data (Constitution I: rules are cited data)

### SourceDoc (registry mirrors `docs/research/domain/SOURCES.md`)

`{ id: "bkk-plan-2556" | "mr33" | "mr55" | "bma-2544" | "bca-2522", title, issuer, url, archivePath, archiveSha256 }`

### Citation

`{ source: SourceDoc["id"], clause: string /* "ข้อ 22 para 3(1)" */, page: number, thai: string, english: string }`

Every citation's `page` + `source` must resolve to an archived PDF page (`docs/research/domain/sources/pdf/*`).
A test fails the build if any rule lacks a citation or points to an unknown source (SC-009).

### Rule

| Field | Type | Notes |
|---|---|---|
| `id` | `RuleId` (string literal union) | e.g. `"far"`, `"osr"`, `"land-open"`, `"mr33-road"`, `"height-plane"`, `"setback-high"`, `"setback-road-low"`, `"setback-side-low"`, `"parking"`, `"use-hotel-rooms"`, `"far-bonus"` |
| `label` | `string` | plain-English name |
| `meaning` | `string` | one-sentence plain English (FR-018) |
| `citations` | `Citation[]` | ≥ 1 |
| `appliesTo` | predicate data: `{ uses?, class?: "high" \| "low" \| "any", zones? }` | data, not code |
| `value` | number, table, or named formula id | e.g. `10` for FAR, `{ residential: 0.30, other: 0.10 }` for land open |
| `status` | `"in-force" \| "to-settle" \| "checked-later"` | FAR bonus = to-settle (FR-017) |

### ZoneRules

`{ code: ZoneCode /* "พ.5" */, name, far, osr, permeableShareOfOpen, useTests: UseTest[], citations }`
— `ya10` added only as data (US6). Thai-digit codes from GIS (`พ.๕`) are normalised to Arabic digits on load.

### UseTest (FR-015)

`{ use: "hotel" | "retail" | "office", threshold: { rooms?: number, gfaM2?: number }, minRoadM: number, stationExempt: true, citation }`

## 3. Derived results (output of `evaluate()`; never stored, recomputed per frame)

### PlotMetrics
`{ areaM2, areaRaiNganWah: { rai, ngan, wah }, frontageLengthM, ccwLocal: Vec2[], isSimple }`

### LimitRow (rules table, US1)
`{ ruleId, permitted: number | string, unit, governing: boolean, citations, note? }`

### Envelope
`{ class: "high" | "low", setbacksM: number[] /* per edge of the CCW plot */, insetPolygon: Vec2[][] /* may be multi-part or empty */, insetAreaM2, parts: { ring: Vec2[], roof: "plane" | "cap" }[] /* footprint pieces, one roof each */, plane: { a, b, c } /* h(x,y) = a·x + b·y + c, the sky plane */, flatCapM?: number /* low class only: 23 m */, streetLineHeightM, backLineHeightM /* 0 when there is no buildable area */, mesh: { positions: Float32Array, indices: Uint32Array } }`

Invariant: `insetPolygon` ⊆ plot; `streetLineHeightM = 2 × (setback + W)` for the high class (SC-001: 72 m); `cap` parts lie where the plane is ≥ `flatCapM`. Class: high when MR 33 ข้อ 2 passes and its 6 m inset is non-empty, otherwise low (TECH_RESEARCH §5 step 6); an empty envelope adds the `NO_BUILDABLE_AREA` notice.

### Floor
`{ level: number /* negative = basement */, use: "parking" | "retail" | "office" | "residential" | "hotel", footprint: Vec2[][], areaM2, baseM, topM }`

### Design
| Field | Notes |
|---|---|
| `typology` | `TypologyId` |
| `class` | which envelope it was sized against |
| `floors` | `Floor[]` |
| `totalGfaM2` | **defined as** Σ `floors[].areaM2` (SC-003) |
| `farUsed`, `heightM`, `floorsAbove`, `basementLevels` | |
| `units?`, `rooms?` | from efficiency and unit/room size |
| `parking` | `{ required, provided, basementSpaces, podiumSpaces, areaM2, levels }` |
| `openSpace` | `{ m2, pctOfPlot, requiredM2, permeableRequiredM2 }` |
| `checklist` | `ChecklistItem[]` |
| `feasible` | `false` → listed with `failReason` (FR-036) |

### ChecklistItem (FR-034; built in `src/domain/checklist/checklist.ts`, Story 4)
```text
{ key: ChecklistKey, label, verdict: Verdict,
  op?: "≤" | "≥" | "<", permitted?, proposed?, unit?,   // pass and fail rows
  gap?: string,                                         // fail rows: "needs road ≥ 18 m, have 12 m"
  readings?: [string, string],                          // to-settle rows
  note?, knownGap?: true, citations: [Citation, ...Citation[]] }
```
- `Verdict` = `"fail" | "to-settle" | "pass" | "checked-later"`, from `VERDICT_ORDER` (the drawer order).
- Rows are keyed by `ChecklistKey`, not `RuleId`: parking, the three ข้อ 22 use tests, the checked-later rows, the EIA and `fits` are not limit rules.
- Invariants: `verdict === "pass"` only if `proposed op permitted` holds (Constitution II, G10). Every row cites at least one archived clause (G9). `feasible === false` ⇔ at least one Fail row.
- `fits` is the one Fail without numbers. It is added when the solver rejects a design and no measured row fails, and its `gap` is the design's `failReason`.

### Evaluation (the single domain output)
```text
{ status: "invalid", issues: InputIssue[] }
| { status: "ok", plot, zone, limits: LimitRow[], envelope: Envelope, designs: [Design, Design, Design],
    recommendation?: { buildingType, totalGfaM2, reason }, notices: Notice[] }
```

### InputIssue / Notice codes (FR-054, Edge Cases)
`PLOT_TOO_FEW_CORNERS`, `PLOT_TOO_MANY_CORNERS`, `PLOT_ZERO_AREA`, `PLOT_SELF_INTERSECTS`,
`PLOT_REPEATED_CORNER`, `PLOT_OUT_OF_RANGE` (a coordinate beyond 10,000 km; Stage 9), `ROAD_WIDTH_MISSING`,
shell-only (set by the store, never by `evaluate()`): `ROAD_WIDTH_UNCONFIRMED`, `ZONE_READING`;
`ASSUMPTION_OUT_OF_RANGE` (with field + allowed range), `NO_BUILDABLE_AREA`;
notices: `ZONE_WHATIF`, `OUTSIDE_PLAN_AREA` (spec Edge Cases, outside Bangkok), `ONE_ROAD_ONLY`, `LARGE_PLOT_PARTIAL`, `FAR_BONUS_OFF`. Shell-only notices
(not from the domain): `SITE_DATA_UNAVAILABLE`, `LINK_UNREADABLE`, `WEBGL_UNAVAILABLE`, `WEBGL_CONTEXT_LOST`.

## 4. Site context (static data, loaded by the shell; see `contracts/site-data.md`)

- **ZonePolygon**: `{ code, subZone, far, osr }` (GeoJSON Polygon/MultiPolygon, WGS84).
- **Building**: `{ id: number, heightM, heightSource: "bma" | "osm" | "estimate" }`.
- **Road**: `{ id, name?, nameTh?, lanes?, laneSource?: "bma" | "osm" }` (LineString).
- **StationBuffer**: `{ name, type }` (500 m polygon).

## 5. State transitions (UI shell, `src/state/`)

```text
Booting ──(link valid)──▶ Ready(scenario from link)
Booting ──(no / bad link)──▶ Ready(default preset) [+ LINK_UNREADABLE notice if bad]
Ready ──(input change)──▶ Ready(new scenario, evaluation recomputed next frame)
Ready ──(evaluation invalid)──▶ Ready(lastValid kept, marked "out of date" + issue shown)
Map:  Loading ─▶ Live | Unavailable(WebGL2 missing) | Lost(context lost) — results unaffected
Site: Loading ─▶ Loaded | Unavailable(notice; plain ground)
```
