// The single domain entry point (contracts/domain-api.md). Pure: same input, same output;
// user input never throws.
import { solveDesigns } from "./design/solve.ts";
import type { Design } from "./design/types.ts";
import { computeEnvelope, type Envelope } from "./geometry/envelope.ts";
import { ensureCcw, signedArea, toRaiNganWah } from "./geometry/polygon.ts";
import { toLocal } from "./geometry/projection.ts";
import { insetPerEdge } from "./geometry/setback.ts";
import { computeLimits, SETBACK_HIGH_M, type LimitInput, type LimitRow } from "./rules/limits.ts";
import type { ZoneRules } from "./rules/types.ts";
import { assumptionIssues, type Assumptions } from "./scenario/assumptions.ts";
import { outcomeOf, pickRecommendation, RECOMMENDABLE, type Recommendation } from "./recommend.ts";
import type { BuildingType, ConcreteBuildingType } from "./scenario/scenario.ts";
import {
  frontageIssues,
  plotIssues,
  roadWidthIssues,
  type InputIssue,
} from "./scenario/validate.ts";
import type { LngLat, RaiNganWah, Vec2 } from "./types.ts";

export type { InputIssue, IssueCode } from "./scenario/validate.ts";

export interface EvaluationInput {
  /** Metres about the plot centroid, any winding (normalised to CCW). */
  plotLocal: readonly Vec2[];
  /** Index into plotLocal: edge i runs from corner i to corner i + 1. */
  frontageEdge: number;
  roadWidthM: number | null;
  zone: ZoneRules;
  zoneIsWhatIf: boolean;
  /** No zone polygon under the plot (e.g. outside Bangkok): OUTSIDE_PLAN_AREA replaces
   * ZONE_WHATIF. */
  outsidePlanArea?: boolean;
  nearStation: boolean;
  buildingType: BuildingType;
  assumptions: Assumptions;
}

/** Plots larger than 10 ha (100,000 m²) raise LARGE_PLOT_PARTIAL (spec Edge Cases, CHK008). */
export const LARGE_PLOT_AREA_M2 = 100_000;

export type NoticeCode =
  | "ZONE_WHATIF"
  | "OUTSIDE_PLAN_AREA"
  | "ONE_ROAD_ONLY"
  | "LARGE_PLOT_PARTIAL"
  | "FAR_BONUS_OFF"
  | "NO_BUILDABLE_AREA";

export interface PlotMetrics {
  areaM2: number;
  areaRaiNganWah: RaiNganWah;
  frontageLengthM: number;
  /** Corners in CCW order; the frontage edge index refers to this list. */
  ccwLocal: readonly Vec2[];
  frontageEdge: number;
  isSimple: boolean;
}

export type Evaluation =
  | { status: "invalid"; issues: InputIssue[] }
  | {
      status: "ok";
      plot: PlotMetrics;
      zone: ZoneRules;
      limits: LimitRow[];
      /**
       * The allowed space: high when MR 33 ข้อ 2 passes and its 6 m inset leaves area, else low.
       */
      envelope: Envelope;
      /** Slab, Podium + tower, Stepped; each sized against its own best class (R7). */
      designs: [Design, Design, Design];
      /**
       * The rules rows for the low-rise class, present when the envelope is high but a design was
       * sized low-rise because that fits more floor area. Pick rows with `viewFor`.
       */
      lowRiseLimits?: LimitRow[];
      notices: NoticeCode[];
      /** Only for "recommend": the pick, whose own result this is (FR-037). */
      recommendation?: Recommendation;
    };

type OkEvaluation = Extract<Evaluation, { status: "ok" }>;

export interface DesignView {
  envelope: Envelope;
  limits: LimitRow[];
  /** High-rise is allowed, but this design follows the low-rise rules (it fits more there). */
  lowRiseByChoice: boolean;
}

/**
 * The envelope and rules rows to show with `design`: the class it was sized against when that
 * differs from the evaluation's (research R7), so the drawn envelope and the rules table never
 * describe different classes.
 */
export function viewFor(e: OkEvaluation, design: Design | null): DesignView {
  if (
    design?.class === "low" &&
    e.envelope.class === "high" &&
    e.lowRiseLimits &&
    design.envelope.insetPolygon.length > 0
  ) {
    return { envelope: design.envelope, limits: e.lowRiseLimits, lowRiseByChoice: true };
  }
  return { envelope: e.envelope, limits: e.limits, lowRiseByChoice: false };
}

/** Live check used while dragging corners (contract helper). */
export function validatePlot(plot: readonly LngLat[]): InputIssue[] {
  return plotIssues(toLocal(plot).local);
}

export function evaluate(input: EvaluationInput): Evaluation {
  const { buildingType: type } = input;
  if (type !== "recommend") return evaluateType({ ...input, buildingType: type });
  const results: OkEvaluation[] = [];
  for (const buildingType of RECOMMENDABLE) {
    const e = evaluateType({ ...input, buildingType });
    // The input checks do not depend on the type: the first invalid result is the answer.
    if (e.status === "invalid") return e;
    results.push(e);
  }
  return withRecommendation(results);
}

/**
 * The five types' results, in RECOMMENDABLE order, → the recommended type's result (the first
 * type's when none fits). Exported so the shell can evaluate the types one per frame and combine
 * them the same way. Results are paired with types by position: any other count throws.
 */
export function withRecommendation(results: readonly OkEvaluation[]): OkEvaluation {
  if (results.length !== RECOMMENDABLE.length)
    throw new Error(
      `withRecommendation needs the ${String(RECOMMENDABLE.length)} types' results in RECOMMENDABLE order, got ${String(results.length)}`,
    );
  const byType = RECOMMENDABLE.map((type, i) => ({ type, e: results[i] as OkEvaluation }));
  const recommendation = pickRecommendation(byType.map(({ type, e }) => outcomeOf(type, e)));
  const shown = byType.find(({ type }) => type === recommendation.type) ?? byType[0];
  return { ...(shown as (typeof byType)[0]).e, recommendation };
}

function evaluateType(input: EvaluationInput & { buildingType: ConcreteBuildingType }): Evaluation {
  const { plotLocal, frontageEdge, roadWidthM, zone } = input;
  const n = plotLocal.length;
  const issues: InputIssue[] = [
    ...plotIssues(plotLocal),
    ...frontageIssues(frontageEdge, n),
    ...roadWidthIssues(roadWidthM),
    ...assumptionIssues(input.assumptions),
  ];
  if (issues.length > 0 || roadWidthM === null) return { status: "invalid", issues };

  const { points, reversed } = ensureCcw(plotLocal);
  // Reversing corners p0…p(n−1) turns edge i into edge n − 2 − i (mod n).
  const edge = reversed ? (((n - 2 - frontageEdge) % n) + n) % n : frontageEdge;
  const a = points[edge] as Vec2;
  const b = points[(edge + 1) % n] as Vec2;
  const areaM2 = signedArea(points);
  const plot: PlotMetrics = {
    areaM2,
    areaRaiNganWah: toRaiNganWah(areaM2),
    frontageLengthM: Math.hypot(b[0] - a[0], b[1] - a[1]),
    ccwLocal: points,
    frontageEdge: edge,
    isSimple: true,
  };

  const limitInput: LimitInput = {
    areaM2,
    frontageLengthM: plot.frontageLengthM,
    roadWidthM,
    zone,
    buildingType: input.buildingType,
  };
  let limits = computeLimits(limitInput);

  const highAllowed = limits.find((r) => r.key === "building-class")?.pass === true;
  const envelopeFor = (cls: Envelope["class"]) =>
    computeEnvelope({ ccw: points, frontageEdge: edge, roadWidthM, class: cls });
  // The 6 m inset binds designs ≥ 23 m or ≥ 10,000 m²; a low-rise design (capped under 23 m) may
  // still fit when it is empty (TECH_RESEARCH §5 step 6, §7.1-C). Keep high if both are empty.
  const high = highAllowed ? envelopeFor("high") : undefined;
  const low = envelopeFor("low");
  let envelope = high ?? low;
  if (high && high.insetPolygon.length === 0 && low.insetPolygon.length > 0) {
    envelope = low;
    // The rules table must describe the same class as the drawn envelope.
    limits = computeLimits({ ...limitInput, highBlockedBySetbacks: true });
  }

  const designs = solveDesigns({
    plotAreaM2: areaM2,
    roadWidthM,
    frontageLengthM: plot.frontageLengthM,
    zone,
    nearStation: input.nearStation,
    buildingType: input.buildingType,
    assumptions: input.assumptions,
    sixMetreInset: insetPerEdge(
      points,
      points.map(() => SETBACK_HIGH_M),
    ),
    envelopes: high ? { high, low } : { low },
  });

  const notices: NoticeCode[] = ["FAR_BONUS_OFF", "ONE_ROAD_ONLY"];
  if (areaM2 > LARGE_PLOT_AREA_M2) notices.unshift("LARGE_PLOT_PARTIAL");
  if (input.outsidePlanArea) notices.unshift("OUTSIDE_PLAN_AREA");
  else if (input.zoneIsWhatIf) notices.unshift("ZONE_WHATIF");
  if (envelope.insetPolygon.length === 0) notices.unshift("NO_BUILDABLE_AREA");
  const lowRiseChosen = envelope.class === "high" && designs.some((d) => d.class === "low");
  return {
    status: "ok",
    plot,
    zone,
    limits,
    envelope,
    designs,
    ...(lowRiseChosen ? { lowRiseLimits: computeLimits({ ...limitInput, lowRiseChosen }) } : {}),
    notices,
  };
}
