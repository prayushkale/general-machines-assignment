# Contract: Domain API (`src/domain/index.ts`)

The only way the UI, map and tests reach the rules and geometry. Pure and deterministic: same
input → same output, no I/O, no clock, no randomness, no exceptions for user input.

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
| G11 | `evaluate` p95 ≤ 50 ms on the benchmark plot with `"recommend"`; on a 100-corner plot, one building type p95 ≤ 50 ms is measured and reported (the shell runs "Recommend one" a type per frame). Revised in Story 7 (PK-43, user decision 2026-12-06) | benchmark (Stage 2 kill #5) |
