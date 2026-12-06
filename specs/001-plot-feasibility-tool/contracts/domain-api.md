# Contract: Domain API (`src/domain/index.ts`)

The only way the UI, map and tests reach the rules and geometry. Pure and deterministic: same
input → same output, no I/O, no clock, no randomness, no exceptions for user input.

**`DOMAIN_API_VERSION = 2`** (Story 7, PK-43, Stage 9 D2): adds "Recommend one", the editable
assumptions' field table and the `ASSUMPTION_OUT_OF_RANGE` issue code below. Version 1 had none
of these; nothing in version 1 changed meaning.

```ts
// Entry point: called once per animation frame at most (research.md R10).
export function evaluate(input: EvaluationInput): Evaluation;

export interface EvaluationInput {
  plotLocal: readonly Vec2[];        // metres about the plot centroid (any winding; normalised to CCW)
  frontageEdge: number;              // index into plotLocal (edge i → i+1)
  roadWidthM: number | null;
  zone: ZoneRules;                   // resolved by the shell: override ?? detected ?? พ.5 what-if
  zoneIsWhatIf: boolean;             // true → ZONE_WHATIF notice
  nearStation: boolean;
  buildingType: BuildingType;        // "recommend" evaluates all five and picks one (result.recommendation)
  assumptions: Assumptions;          // defaults already merged with user overrides
}

// Evaluation (ok) gains, only for buildingType "recommend" (FR-037):
//   recommendation?: Recommendation;   // the pick; the result shown is the pick's own result
export type Recommendation =
  | { type: ConcreteBuildingType; floorAreaM2: number; useAreaM2: number; reason: string }
  | { type: null; floorAreaM2: 0; useAreaM2: 0; reason: string };   // no type fits
export type ConcreteBuildingType = Exclude<BuildingType, "recommend">;
export const RECOMMENDABLE: readonly ConcreteBuildingType[];   // the five, in the selector's order
// The five types' ok results, in RECOMMENDABLE order → the pick's result with `recommendation`
// (the first type's result when none fits). Lets the shell evaluate one type per frame (G11).
// THROWS (a programming error, never user input) unless given exactly RECOMMENDABLE.length results.
export function withRecommendation(results: readonly OkEvaluation[]): OkEvaluation;
export const BUILDING_TYPE_LABELS: Readonly<Record<BuildingType, string>>;

// Editable assumptions (FR-052, US3-5): the editor's field table and its checks.
export type AssumptionField = "efficiency" | "condoUnitM2" | "hotelRoomM2" | `f2f.${keyof FloorToFloor}`
  | "podiumFloors" | "basementLevels" | "parkingM2PerSpace" | "mixedSplit";
export interface AssumptionRange {   // readonly; min/max inclusive, in model units
  field: Exclude<AssumptionField, "mixedSplit">; label: string; min: number; max: number;
  integer: boolean; scale: number /* shown = value × scale */; unit: string;
}
export const ASSUMPTION_FIELDS: readonly AssumptionRange[];          // in the editor's order
export function assumptionIssues(a: Assumptions): AssumptionIssue[]; // one per field out of range
export function readField(a: Assumptions, field: AssumptionRange["field"]): number;
export function writeField(a: Assumptions, field: AssumptionRange["field"], v: number): Assumptions;
export function shownValue(r: AssumptionRange, v: number): string;  // 0.755 → "75.5" for efficiency
export function rangeText(r: AssumptionRange): string;              // "40–95 %"
export function rangeMessage(r: AssumptionRange): string;           // "… must be 40–95 %"
export const MIXED_SPLIT_MESSAGE: string;
// InputIssue codes gain "ASSUMPTION_OUT_OF_RANGE" (with the field at fault): evaluate() returns
// status "invalid" for an out-of-range assumption, re-checking what the store already checked.

// Helpers the shell also needs (all pure):
export function toLocal(plot: readonly LngLat[]): { origin: LngLat; local: Vec2[] };
export function toLngLat(origin: LngLat, p: Vec2): LngLat;
export function plotArea(plot: readonly LngLat[]): { m2: number; rai: number; ngan: number; wah: number };
export function validatePlot(plot: readonly LngLat[]): InputIssue[];   // used live while dragging
export function suggestFrontage(plotLocal: readonly Vec2[], roadsLocal: readonly Vec2[][]): number;
export function estimateRoadWidth(lanes: number): number;              // research.md R5
export const DEFAULT_ASSUMPTIONS: Assumptions;
export const RULESETS: Readonly<Record<ZoneCode, ZoneRules>>;
export const SOURCES: Readonly<Record<SourceId, SourceDoc>>;
```

## Guarantees (each backed by a test in `src/domain/**/*.test.ts`)

| # | Guarantee | Test type |
|---|---|---|
| G1 | Ratchadamri preset (6,400 m², พ.5, W = 30, hotel-retail) → limits: GFA 64,000; open space ≥ 1,920; permeable ≥ 960; setback 6; street-line height 72 | example (SC-001) |
| G2 | Same plot, W = 12 → GFA cap 30,000 governed by MR 33 ข้อ 2; W = 8 → no design ≥ 23 m or ≥ 10,000 m² | example (SC-002) |
| G3 | For every design: \|Σ floors − totalGfaM2\| ≤ 1 m² | property, all presets × 5 types + ≥ 20 random plots (SC-003) |
| G4 | Every `feasible` design: each floor ⊆ its envelope's inset polygon, every floor-top vertex ≤ plane, open space ≥ required, parking provided ≥ required | property (SC-004) |
| G5 | Design ≥ 23 m or ≥ 10,000 m² ⇒ checked against the 6 m inset | property (Stage 2 §7.1-C) |
| G6 | Per-edge setback: L-plot fixture → 384 m² (6 m all) and 416 m² (2 m on x = 20); (17.5, 20.5) excluded | example (Stage 2 §7.1-B) |
| G7 | Result invariant under corner order (CW/CCW), start corner, translation and rotation | property |
| G8 | Invalid input returns `status: "invalid"` with a coded issue; never throws | property (random junk) |
| G9 | Every `LimitRow` and `ChecklistItem` has ≥ 1 citation that resolves in `SOURCES` | example (SC-009) |
| G10 | No checklist item is `"pass"` unless numerically evaluated | example per rule |
| G11 | `evaluate` p95 ≤ 50 ms on the benchmark plot with `"recommend"`; on a 100-corner plot, one building type p95 ≤ 50 ms is measured and reported (the shell runs "Recommend one" a type per frame), and gated at ≤ 100 ms (2 × CI headroom). Revised in Story 7 (PK-43, user decision 2026-12-06) | timed test `evaluate.speed.test.ts`, run alone by `pnpm test:speed`; benchmark `pnpm bench` (Stage 2 kill #5) |
