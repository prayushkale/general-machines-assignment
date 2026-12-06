// What the narration says, and when (spec 002 § S14 AC2), read from app store changes:
// - a plot is chosen: the example loads, or a drawn / adopted plot's site answers arrive;
// - an input is needed: the road edge (no road found), then the road width (none known);
// - the building is ready: on the stage's "build ready" event (PK-67), see useNarration.
import { buildLine, plotLine, promptLine, type Line } from "../audio/lines.ts";
import { NO_ROAD_NOTE } from "../data/siteQueries.ts";
import { BUILDING_TYPE_LABELS, plotArea, RULESETS, type Design } from "../domain/index.ts";
import { resolvedZoneOf, type AppState, type AppStore, type OkEvaluation } from "../state/store.ts";
import { TYPOLOGY_NAMES } from "./typologyNames.ts";

const NO_ROAD = new Set<string>(Object.values(NO_ROAD_NOTE));

/** A road was found for the plot (named or not): a preset, or site answers that found one. */
const roadFound = (s: AppState) =>
  s.presetId !== null || s.roadName !== null || !NO_ROAD.has(s.roadNote);

function plotFacts(s: AppState): Line {
  const zone = resolvedZoneOf(s.zone, s.scenario.zoneOverride);
  return plotLine({
    areaM2: plotArea(s.scenario.plot).m2,
    zone: { ...zone, name: RULESETS[zone.code].name },
    roadFound: roadFound(s),
    roadName: s.roadName,
    roadWidthM: s.scenario.roadWidthM,
  });
}

/** The plot went away, a new drawing started, or another plot took its place (a confirmed
 * drawing or an adopted lot starts reading its site): whatever is being said is out of date. */
export function plotLeft(prev: AppState, next: AppState): boolean {
  const had = prev.scenario.plot.length > 0 && prev.draw.mode !== "drawing";
  const replaced = prev.zone.status !== "reading" && next.zone.status === "reading";
  return had && (next.scenario.plot.length === 0 || next.draw.mode === "drawing" || replaced);
}

/** The lines to speak for one store change (none for what-if tweaks and corner drags). */
export function plotCues(prev: AppState, next: AppState): Line[] {
  const { scenario } = next;
  if (scenario.plot.length === 0 || next.draw.mode === "drawing") return [];
  if (next.presetId !== null) {
    return next.presetId === prev.presetId ? [] : [plotFacts(next)];
  }
  // A drawn plot: once its site answers arrive (the zone stops "reading").
  if (prev.zone.status === "reading" && next.zone.status !== "reading") {
    const prompt = !roadFound(next)
      ? promptLine("road-edge")
      : scenario.roadWidthM === null
        ? promptLine("road-width")
        : null;
    return prompt ? [plotFacts(next), prompt] : [plotFacts(next)];
  }
  // The road edge was picked on the same plot and the width is still unknown.
  if (
    scenario.plot === prev.scenario.plot &&
    scenario.frontageEdge !== prev.scenario.frontageEdge &&
    scenario.roadWidthM === null
  ) {
    return [promptLine("road-width")];
  }
  return [];
}

/**
 * Calls `say` with each line `plotCues` finds, and `hush` when the plot goes (Start over, Clear,
 * a new drawing). Store updates made together (the site answers set the zone, then patch the
 * scenario) are compared as one change, a microtask later, so a half-applied answer never
 * prompts for a width that is about to arrive.
 */
export function subscribeCues(
  store: AppStore,
  say: (line: Line) => void,
  hush: () => void = () => undefined,
): () => void {
  let before: AppState | null = null;
  let live = true;
  const off = store.subscribe((_, prev) => {
    if (before !== null) return;
    before = prev;
    queueMicrotask(() => {
      const from = before;
      before = null;
      if (!live || from === null) return;
      const now = store.getState();
      if (plotLeft(from, now)) hush();
      for (const line of plotCues(from, now)) say(line);
    });
  });
  return () => {
    live = false;
    off();
  };
}

/** Wording for the zone use tests (ข้อ 22) a design can stop at. */
const USE_CAP: Record<string, string> = {
  "use-hotel": "the hotel-room cap for this road",
  "use-retail": "the retail floor-area cap for this road",
  "use-office": "the office floor-area cap for this road",
};

/**
 * The rule that stopped the design growing, worked out as the checklist does: at its floor-area
 * cap (within 1 m²) that cap's rule (FAR, the MR 33 road cap, or the low-rise size limit);
 * else a zone use test it was capped at; else the height plane.
 */
export function limitedBy(result: OkEvaluation, design: Design): string {
  if (design.totalGfaM2 >= design.gfaCapM2 - 1) {
    const farCap = Math.floor(result.zone.far * result.plot.areaM2 + 1e-6);
    if (design.gfaCapM2 >= farCap) return "the floor area ratio";
    return design.class === "high" ? "the road-width cap on floor area" : "the low-rise size limit";
  }
  const capped = design.checklist.find(
    (i) =>
      i.key in USE_CAP &&
      i.proposed !== undefined &&
      i.permitted !== undefined &&
      i.proposed >= i.permitted - 1 &&
      i.note?.startsWith("Capped at") === true,
  );
  return capped ? (USE_CAP[capped.key] ?? "the height limit") : "the height limit";
}

/** "Building ready" for the selected design of the current result; null before there is one. */
export function buildCue(s: AppState): Line | null {
  const result = s.lastValid;
  const design = result?.designs.find((d) => d.typology === s.scenario.selectedDesign);
  if (!result || !design) return null;
  const type = result.recommendation?.type ?? s.scenario.buildingType;
  return buildLine({
    buildingType: BUILDING_TYPE_LABELS[type],
    typology: TYPOLOGY_NAMES[design.typology].name,
    feasible: design.feasible,
    ...(design.failReason !== undefined && { failReason: design.failReason }),
    floorsAbove: design.floorsAbove,
    totalGfaM2: design.totalGfaM2,
    gfaCapM2: design.gfaCapM2,
    limitedBy: limitedBy(result, design),
  });
}
