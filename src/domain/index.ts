// Public API of the pure domain core (contracts/domain-api.md).
// PURE: no DOM, no I/O, no clock, no randomness. ESLint enforces this (ADR-003).
import { PA5 } from "./rules/data/pa5.ts";
import { YA10 } from "./rules/data/ya10.ts";
import type { ZoneCode, ZoneRules } from "./rules/types.ts";

/** Bumped when the public domain API changes shape. */
export const DOMAIN_API_VERSION = 2;

export const RULESETS: Readonly<Record<ZoneCode, ZoneRules>> = { "พ.5": PA5, "ย.10": YA10 };

export {
  LARGE_PLOT_AREA_M2,
  evaluate,
  validatePlot,
  viewFor,
  withRecommendation,
} from "./evaluate.ts";
export { RECOMMENDABLE, bestDesign } from "./recommend.ts";
export type { Recommendation } from "./recommend.ts";
export type {
  Evaluation,
  EvaluationInput,
  InputIssue,
  IssueCode,
  NoticeCode,
  PlotMetrics,
} from "./evaluate.ts";
export type { Design, Floor, FloorUse, OpenSpaceSummary, ParkingSummary } from "./design/types.ts";
export { VERDICT_ORDER, verdictCounts } from "./checklist/checklist.ts";
export type { ChecklistItem, ChecklistKey, Verdict } from "./checklist/checklist.ts";
export {
  CSV_HEADER,
  EXPORT_VERDICT_WORD,
  checklistCsv,
  checklistFileName,
} from "./checklist/export.ts";
export type { ClauseLookup, ExportDesign } from "./checklist/export.ts";
export { SLAB_DEPTH_M } from "./design/slab.ts";
export { TOWER_PLATE_SHARE } from "./design/podiumTower.ts";
export type { Envelope, EnvelopeClass, EnvelopePart } from "./geometry/envelope.ts";
export type { EnvelopeMesh } from "./geometry/envelopeMesh.ts";
export { plotArea } from "./geometry/polygon.ts";
export { distToRoads, suggestFrontage } from "./geometry/frontage.ts";
export { estimateRoadWidth } from "./scenario/roadWidth.ts";
export { MAX_CORNERS, issue } from "./scenario/validate.ts";
export { heightAt } from "./geometry/skyPlane.ts";
export type { Plane } from "./geometry/skyPlane.ts";
export { toLngLat, toLocal } from "./geometry/projection.ts";
export { RULES } from "./rules/data/pa5.ts";
export type { LimitKey, LimitRow } from "./rules/limits.ts";
export { SOURCES, citationLabel, sourcePageUrl } from "./rules/sources.ts";
export type {
  Citation,
  Rule,
  RuleId,
  RuleStatus,
  SourceDoc,
  SourceId,
  ZoneCode,
  ZoneRules,
} from "./rules/types.ts";
export {
  ASSUMPTION_FIELDS,
  DEFAULT_ASSUMPTIONS,
  MIXED_SPLIT_MESSAGE,
  assumptionIssues,
  rangeMessage,
  rangeText,
  readField,
  shownValue,
  writeField,
} from "./scenario/assumptions.ts";
export type { AssumptionField, AssumptionRange, Assumptions } from "./scenario/assumptions.ts";
export { BUILDING_TYPE_LABELS } from "./scenario/scenario.ts";
export type {
  BuildingType,
  ConcreteBuildingType,
  RoadWidthSource,
  Scenario,
  TypologyId,
} from "./scenario/scenario.ts";
export type { LngLat, RaiNganWah, Vec2 } from "./types.ts";
