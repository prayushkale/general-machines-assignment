// What the narration says, and when (spec 002 § S14 AC2), read from app store changes:
// - a plot is chosen: the example loads, or a drawn / adopted plot's site answers arrive;
// - an input is needed: the road edge (no road found), then the road width (none known);
// - the building is ready: on the stage's "build ready" event (PK-67), see useNarration.
import { buildLine, plotLine, promptLine, type Line } from "../audio/lines.ts";
import { BUILDING_TYPE_LABELS, plotArea, RULESETS, viewFor } from "../domain/index.ts";
import { resolvedZoneOf, type AppState, type AppStore } from "../state/store.ts";
import { TYPOLOGY_NAMES } from "./typologyNames.ts";

function plotFacts(s: AppState): Line {
  const zone = resolvedZoneOf(s.zone, s.scenario.zoneOverride);
  return plotLine({
    areaM2: plotArea(s.scenario.plot).m2,
    zone: { ...zone, name: RULESETS[zone.code].name },
    roadName: s.roadName,
    roadWidthM: s.scenario.roadWidthM,
  });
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
    const prompt =
      next.roadName === null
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
 * Calls `say` with each line `plotCues` finds. Store updates made together (the site answers
 * set the zone, then patch the scenario) are compared as one change, a microtask later, so a
 * half-applied answer never prompts for a width that is about to arrive.
 */
export function subscribeCues(store: AppStore, say: (line: Line) => void): () => void {
  let before: AppState | null = null;
  let live = true;
  const off = store.subscribe((_, prev) => {
    if (before !== null) return;
    before = prev;
    queueMicrotask(() => {
      const from = before;
      before = null;
      if (!live || from === null) return;
      for (const line of plotCues(from, store.getState())) say(line);
    });
  });
  return () => {
    live = false;
    off();
  };
}

/** "Building ready" for the selected design of the current result; null before there is one. */
export function buildCue(s: AppState): Line | null {
  const result = s.lastValid;
  const design = result?.designs.find((d) => d.typology === s.scenario.selectedDesign);
  if (!result || !design) return null;
  const type = result.recommendation?.type ?? s.scenario.buildingType;
  const cap = viewFor(result, design).limits.find((r) => r.key === "floor-area");
  // At its cap (within 1 m², as the design note does), floor area is the limit: the low-rise
  // size limit when the design's cap is under the plot's, else the road cap or FAR. Below it,
  // the height plane stopped it.
  const atCap = design.totalGfaM2 >= design.gfaCapM2 - 1;
  const limitedBy = !atCap
    ? "the height limit"
    : cap && typeof cap.permitted === "number" && design.gfaCapM2 < cap.permitted - 1
      ? "the low-rise size limit"
      : cap?.ruleId === "mr33-road"
        ? "the road-width cap on floor area"
        : "the floor area ratio";
  return buildLine({
    buildingType: BUILDING_TYPE_LABELS[type],
    typology: TYPOLOGY_NAMES[design.typology].name,
    feasible: design.feasible,
    ...(design.failReason !== undefined && { failReason: design.failReason }),
    floorsAbove: design.floorsAbove,
    totalGfaM2: design.totalGfaM2,
    gfaCapM2: design.gfaCapM2,
    limitedBy,
  });
}
