// Editable modelling defaults (data-model.md Assumptions, FR-052, Constitution II).

export interface FloorToFloor {
  residential: number;
  hotel: number;
  office: number;
  retail: number;
  parking: number;
}

export interface MixedSplit {
  retail: number;
  office: number;
  residential: number;
}

export interface Assumptions {
  /** Net ÷ gross floor area. */
  efficiency: number;
  condoUnitM2: number;
  hotelRoomM2: number;
  f2f: FloorToFloor;
  podiumFloors: number;
  basementLevels: number;
  parkingM2PerSpace: number;
  mixedSplit: MixedSplit;
}

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  efficiency: 0.75,
  condoUnitM2: 45,
  hotelRoomM2: 40,
  f2f: { residential: 3.2, hotel: 3.2, office: 4.0, retail: 4.5, parking: 3.0 },
  podiumFloors: 2,
  basementLevels: 2,
  parkingM2PerSpace: 30,
  mixedSplit: { retail: 20, office: 40, residential: 40 },
};

export type AssumptionField =
  | "efficiency"
  | "condoUnitM2"
  | "hotelRoomM2"
  | `f2f.${keyof FloorToFloor}`
  | "podiumFloors"
  | "basementLevels"
  | "parkingM2PerSpace"
  | "mixedSplit";

export interface AssumptionRange {
  readonly field: Exclude<AssumptionField, "mixedSplit">;
  readonly label: string;
  /** Inclusive, in the model's units (efficiency is a fraction). */
  readonly min: number;
  readonly max: number;
  readonly integer: boolean;
  /** Shown value = model value × scale (efficiency shows as %). */
  readonly scale: number;
  readonly unit: string;
}

const f2fRange = (use: keyof FloorToFloor, label: string): AssumptionRange => ({
  field: `f2f.${use}`,
  label: `${label} floor-to-floor height`,
  min: 2.5,
  max: 8,
  integer: false,
  scale: 1,
  unit: "m",
});

/** The editable numbers and their ranges (data-model.md Assumptions), in the editor's order. */
export const ASSUMPTION_FIELDS: readonly AssumptionRange[] = [
  {
    field: "efficiency",
    label: "Efficiency (net ÷ gross)",
    min: 0.4,
    max: 0.95,
    integer: false,
    scale: 100,
    unit: "%",
  },
  {
    field: "condoUnitM2",
    label: "Average condo unit",
    min: 20,
    max: 300,
    integer: false,
    scale: 1,
    unit: "m²",
  },
  {
    field: "hotelRoomM2",
    label: "Average hotel room",
    min: 18,
    max: 150,
    integer: false,
    scale: 1,
    unit: "m²",
  },
  f2fRange("residential", "Residential"),
  f2fRange("hotel", "Hotel"),
  f2fRange("office", "Office"),
  f2fRange("retail", "Retail"),
  f2fRange("parking", "Parking"),
  {
    field: "podiumFloors",
    label: "Retail podium floors",
    min: 0,
    max: 6,
    integer: true,
    scale: 1,
    unit: "",
  },
  {
    field: "basementLevels",
    label: "Basement parking levels",
    min: 0,
    max: 4,
    integer: true,
    scale: 1,
    unit: "",
  },
  {
    field: "parkingM2PerSpace",
    label: "Parking area per space",
    min: 20,
    max: 50,
    integer: false,
    scale: 1,
    unit: "m²",
  },
];

export function readField(a: Assumptions, field: AssumptionRange["field"]): number {
  if (field.startsWith("f2f.")) return a.f2f[field.slice(4) as keyof FloorToFloor];
  return a[field as Exclude<AssumptionRange["field"], `f2f.${string}`>];
}

/**
 * `a` with one field set; the rest kept. The spread's computed key widens to `string` for
 * TypeScript, so `field` (always a key of Assumptions here) is not re-checked by the compiler.
 */
export function writeField(
  a: Assumptions,
  field: AssumptionRange["field"],
  v: number,
): Assumptions {
  if (field.startsWith("f2f.")) return { ...a, f2f: { ...a.f2f, [field.slice(4)]: v } };
  return { ...a, [field]: v };
}

/** A model value as the editor shows it: scaled (efficiency 0.755 → "75.5"), 2 decimals at most. */
export const shownValue = (r: AssumptionRange, v: number): string =>
  String(Math.round(v * r.scale * 100) / 100);

/** The allowed range as shown: "40–95 %". */
export const rangeText = (r: AssumptionRange): string =>
  `${shownValue(r, r.min)}–${shownValue(r, r.max)}${r.unit ? ` ${r.unit}` : ""}`;

/** "Efficiency (net ÷ gross) must be 40–95 %"; integer fields say "a whole number". */
export function rangeMessage(r: AssumptionRange): string {
  const span = rangeText(r);
  return r.integer ? `${r.label} must be a whole number, ${span}` : `${r.label} must be ${span}`;
}

export const MIXED_SPLIT_MESSAGE = "The mixed-use split must be whole numbers adding up to 100 %";

export interface AssumptionIssue {
  code: "ASSUMPTION_OUT_OF_RANGE";
  field: AssumptionField;
  message: string;
}

function inRange(r: AssumptionRange, v: number): boolean {
  return Number.isFinite(v) && v >= r.min && v <= r.max && (!r.integer || Number.isInteger(v));
}

/** One issue per out-of-range field, in editor order (spec Edge Case: extreme values). */
export function assumptionIssues(a: Assumptions): AssumptionIssue[] {
  const issues: AssumptionIssue[] = ASSUMPTION_FIELDS.filter(
    (r) => !inRange(r, readField(a, r.field)),
  ).map((r) => ({ code: "ASSUMPTION_OUT_OF_RANGE", field: r.field, message: rangeMessage(r) }));
  const { retail, office, residential } = a.mixedSplit;
  const shares = [retail, office, residential];
  const splitOk =
    shares.every((v) => Number.isInteger(v) && v >= 0) && shares.reduce((s, v) => s + v, 0) === 100;
  if (!splitOk)
    issues.push({
      code: "ASSUMPTION_OUT_OF_RANGE",
      field: "mixedSplit",
      message: MIXED_SPLIT_MESSAGE,
    });
  return issues;
}
