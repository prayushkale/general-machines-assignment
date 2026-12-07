// App state: the Scenario plus the latest evaluation (data-model.md §5). zustand vanilla
// store, so the map layer (Story 2) can subscribe without React.
import { createStore, type StoreApi } from "zustand/vanilla";
import { resolveZone, type ResolvedZone, type RoadWidthPrefill } from "../data/siteQueries.ts";
import {
  DEFAULT_ASSUMPTIONS,
  MAX_CORNERS,
  RECOMMENDABLE,
  assumptionIssues,
  bestDesign,
  withRecommendation,
  type Assumptions,
  type LngLat,
  RULESETS,
  evaluate,
  issue,
  toLocal,
  validatePlot,
  type BuildingType,
  type Evaluation,
  type InputIssue,
  type Scenario,
  type TypologyId,
  type ZoneCode,
} from "../domain/index.ts";
import { EMPTY_HISTORY, record, redo, undo, type History } from "./history.ts";
import { closedCorners } from "./parallelogram.ts";
import { PRESETS, type Preset } from "./presets.ts";
import { browserFrame, createFrameScheduler, type RequestFrame } from "./scheduler.ts";
import { browserEvaluator, type Evaluator } from "../workers/evaluator.ts";

export type OkEvaluation = Extract<Evaluation, { status: "ok" }>;

/** Where `lastValid` came from: the plot and preset of the scenario it evaluated. Set in the
 * same update as `lastValid`, so the stage never pairs a new place with an old envelope. */
export interface ValidInput {
  plot: readonly LngLat[];
  /** null for a drawn plot. */
  presetId: string | null;
  /** Changes when the place changes (a preset or a newly drawn plot), not on a corner drag. */
  placeKey: string;
  roadName: string;
}

/** The zone under the plot: from the preset or the zone map, still being read, outside every
 * zone polygon (outside Bangkok), or unknown because the zone map did not load. */
export type ZoneDetection =
  | { status: "known"; code: string }
  | { status: "reading" }
  | { status: "outside" }
  | { status: "unavailable" };

/** Top-down drawing view, or the tilted 3D view. */
export type ViewMode = "plan" | "3d";

/** How the surrounding buildings are drawn (spec S8; wired to the map there). */
export type NeighboursMode = "solid" | "ghost" | "off";

/** Where the map camera is: saved with the session so a refresh looks the same (PK-58). */
export interface Camera {
  center: LngLat;
  zoom: number;
  bearing: number;
  pitch: number;
}

/** Where a first visit starts (central Bangkok); "Start over" goes back there. */
export const START_CENTER: LngLat = [100.5408, 13.7453];

/** Drawing (DESIGN §8): corners are clicked in "drawing", dragged in "editing". */
export type DrawState =
  { mode: "idle" } | { mode: "drawing"; corners: readonly LngLat[] } | { mode: "editing" };

/** What the site data says about a drawn plot (src/data/siteQueries.ts). Fields left out are
 * kept: after a corner drag only the zone and station are re-read. */
export interface SiteAnswers {
  /** The plot these answers are for; ignored if the plot has changed since. */
  plot: readonly LngLat[];
  zone?: ZoneDetection;
  nearStation?: boolean;
  /** −1: no road nearby, keep the current edge. */
  frontageEdge?: number;
  roadName?: string | null;
  prefill?: RoadWidthPrefill;
}

export interface AppState {
  /** null for a drawn (or cleared) plot. */
  presetId: string | null;
  scenario: Scenario;
  zone: ZoneDetection;
  draw: DrawState;
  /** The road the frontage faces, as named in the map data or the preset. */
  roadName: string | null;
  /** Where the road width came from (FR-007), shown under the stepper. */
  roadNote: string;
  /** A searched place for the stage to fly to (AC3); a new object per search. */
  viewTarget: { center: LngLat } | null;
  /** Result for the current scenario; null only before the first evaluation. */
  evaluation: Evaluation | null;
  /** The most recent valid result, kept on screen (marked out of date) while input is invalid. */
  lastValid: OkEvaluation | null;
  /** The input that produced `lastValid`; null exactly when `lastValid` is. */
  lastValidInput: ValidInput | null;
  /** "Recommend one" is evaluating the five types, one per frame (G11), or, off the main thread,
   * any evaluation is still on its way (PK-93); the previous result stays on screen meanwhile. */
  comparing: boolean;
  /** Plan or 3D: drawing, clearing and a searched place switch to Plan, the example to 3D. */
  view: ViewMode;
  neighbours: NeighboursMode;
  /** The camera when it last settled; null before the map has reported one. */
  camera: Camera | null;
  /** The user set the station flag on this drawn plot: re-reads after a drag keep it (A3). */
  stationByUser: boolean;
  /** While drawing: the place Cancel goes back to, saved with the session (PK-58 Stage 9). */
  drawingOver: PlaceBeforeDraw | null;
  /** There is a shape step to undo / redo (PK-60); the history itself is not saved. */
  canUndo: boolean;
  canRedo: boolean;
  setPreset: (id: string) => void;
  setRoadWidth: (metres: number | null) => void;
  setNearStation: (near: boolean) => void;
  setBuildingType: (type: BuildingType) => void;
  /** Merges over the current assumptions if every value is in range; otherwise changes nothing
   * and returns the issues, for the editor to show in place (US3-5). */
  setAssumptions: (patch: Partial<Assumptions>) => InputIssue[];
  resetAssumptions: () => void;
  /** "Show what the law removes" (DESIGN §2); display only, part of the shared link. */
  setShowRemoved: (show: boolean) => void;
  /** The design drawn in 3D (US2-5); view only, `evaluate` does not read it. */
  setSelectedDesign: (typology: TypologyId) => void;
  startDrawing: () => void;
  addCorner: (corner: LngLat) => void;
  /** Takes back the last shape step (PK-60): a corner, a drag, Confirm, Clear, a new drawing. */
  undo: () => void;
  redo: () => void;
  cancelDrawing: () => void;
  /** Closes the shape; needs at least 3 corners (AC5). */
  confirmDrawing: () => void;
  /** PK-64: makes these corners the plot, as if drawn and confirmed (one undo step; three corners
   * stay a triangle). Used for "Use this lot as my plot". */
  adoptPlot: (corners: readonly LngLat[]) => void;
  moveCorner: (index: number, corner: LngLat) => void;
  /** PK-51: a new corner on edge `edge` (between corners `edge` and `edge + 1`), while editing;
   * at most MAX_CORNERS. The road edge stays on the same road edge. */
  insertCorner: (edge: number, corner: LngLat) => void;
  /** PK-51: removes a corner while editing, never below 3; the road edge stays on the same road
   * edge (or the edge the removal merges it into). */
  removeCorner: (index: number) => void;
  /** A corner drag starts / ends: all its moves are one undo step. */
  beginCornerDrag: () => void;
  endCornerDrag: () => void;
  applySiteAnswers: (answers: SiteAnswers) => void;
  setFrontageEdge: (edge: number) => void;
  /** null: use the detected zone. */
  setZoneOverride: (code: ZoneCode | null) => void;
  /** Accepts an estimated width (research R5): results wait for this. */
  confirmRoadWidth: () => void;
  /** No plot: the stage's empty card (CHK010). */
  clearPlot: () => void;
  goTo: (center: LngLat) => void;
  setView: (view: ViewMode) => void;
  setNeighbours: (mode: NeighboursMode) => void;
  setCamera: (camera: Camera) => void;
  /** Back to a first visit: no plot, every setting at its default, the map at the start. */
  startOver: () => void;
}

export type AppStore = StoreApi<AppState>;

export const ROAD_MIN_M = 1;
export const ROAD_MAX_M = 200;
/** A click this close to the last corner (a double-click) adds no corner. */
const SAME_CORNER_M = 0.5;
const NEW_EDGE_NOTE = "Set the width for this road";

/** What stops a drawing from being confirmed (spec Edge Cases: fewer than 3 corners, or zero
 * area). Crossing edges do not: the user drags a corner to fix them after confirming (AC4).
 * Three corners are checked as the parallelogram Confirm makes of them (PK-59). */
export function drawingIssues(corners: readonly LngLat[]): InputIssue[] {
  if (corners.length < 3) return [issue("PLOT_TOO_FEW_CORNERS")];
  return validatePlot(closedCorners(corners)).filter((i) => i.code !== "PLOT_SELF_INTERSECTS");
}

/** The zone rules used for a detection and the user's override, and how they are labelled. The
 * one place both the evaluation and the Plot card's notice come from. */
export function resolvedZoneOf(detection: ZoneDetection, override: ZoneCode | null): ResolvedZone {
  return resolveZone(
    detection.status === "known"
      ? { code: detection.code }
      : detection.status === "outside"
        ? null
        : // Still reading, or the zone map failed: a พ.5 what-if, not "outside Bangkok".
          { code: "" },
    override,
  );
}

function presetById(id: string): Preset {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) throw new Error(`Unknown preset "${id}"`);
  return preset;
}

export function scenarioFromPreset(p: Preset): Scenario {
  return {
    plot: p.plot,
    frontageEdge: p.frontageEdge,
    roadWidthM: p.roadWidthM,
    roadWidthSource: "preset",
    zoneOverride: p.zone,
    // Stored in the preset and checked against the station data (PK-85): presets skip the site
    // queries that answer this for drawn plots.
    nearStation: p.nearStation,
    buildingType: p.buildingType,
    assumptions: {},
    selectedDesign: "podium-tower",
    showRemoved: true,
  };
}

/** `buildingType` evaluates one type in place of the scenario's (the per-frame Recommend). */
export function evaluateScenario(
  s: Scenario,
  detection: ZoneDetection = { status: "unavailable" },
  buildingType: BuildingType = s.buildingType,
): Evaluation {
  const zone = resolvedZoneOf(detection, s.zoneOverride);
  const result = evaluate({
    plotLocal: toLocal(s.plot).local,
    frontageEdge: s.frontageEdge,
    // An estimate drives the height and floor-area caps, so results wait until it is confirmed.
    roadWidthM: s.roadWidthSource === "estimate" ? null : s.roadWidthM,
    zone: RULESETS[zone.code],
    zoneIsWhatIf: zone.whatIf,
    outsidePlanArea: zone.outside,
    nearStation: s.nearStation,
    buildingType,
    assumptions: { ...DEFAULT_ASSUMPTIONS, ...s.assumptions },
  });
  const issues =
    result.status === "invalid"
      ? result.issues.map((i) =>
          i.code === "ROAD_WIDTH_MISSING" && s.roadWidthSource === "estimate"
            ? issue("ROAD_WIDTH_UNCONFIRMED")
            : i,
        )
      : [];
  // Results wait for the zone map like they wait for a width: the rules depend on it.
  if (detection.status === "reading" && s.zoneOverride === null) issues.push(issue("ZONE_READING"));
  return issues.length > 0 ? { status: "invalid", issues } : result;
}

/** Everything a preset sets besides the scenario. */
function presetPlace(
  p: Preset,
): Pick<
  AppState,
  "presetId" | "scenario" | "zone" | "draw" | "roadName" | "roadNote" | "stationByUser"
> {
  return {
    presetId: p.id,
    scenario: scenarioFromPreset(p),
    // The preset's station answer is the data's, not one the user gave (PK-85).
    stationByUser: false,
    zone: { status: "known", code: p.zone },
    draw: { mode: "idle" },
    roadName: p.roadName,
    roadNote: p.roadWidthNote,
  };
}

const NO_PLOT = { evaluation: null, lastValid: null, lastValidInput: null } as const;

/** The scenario before any plot (PK-57 AC1): no corners, no road width, no zone override. */
const EMPTY_SCENARIO: Scenario = {
  plot: [],
  frontageEdge: 0,
  roadWidthM: null,
  roadWidthSource: "unset",
  zoneOverride: null,
  nearStation: false,
  // PK-101: drawn and adopted plots start on "Recommend one".
  buildingType: "recommend",
  assumptions: {},
  selectedDesign: "podium-tower",
  showRemoved: true,
};

/** The state a first visit starts in, before any plot (PK-57). */
const EMPTY_PLACE = {
  presetId: null,
  scenario: EMPTY_SCENARIO,
  zone: { status: "reading" },
  draw: { mode: "idle" },
  roadName: null,
  roadNote: "",
  view: "plan",
  neighbours: "solid",
  camera: null,
  stationByUser: false,
} as const satisfies Partial<AppState>;

/** The place a drawing replaces: what Cancel brings back. */
export type PlaceBeforeDraw = Pick<
  AppState,
  "presetId" | "scenario" | "zone" | "draw" | "roadName" | "roadNote" | "stationByUser"
>;

/** What a saved session (src/state/session.ts) brings back; checked before it gets here.
 * `drawing`: corners of a drawing in progress over that place (null when not drawing). */
export type RestoredState = { drawing: readonly LngLat[] | null } & Pick<
  AppState,
  | "presetId"
  | "scenario"
  | "zone"
  | "draw"
  | "roadName"
  | "roadNote"
  | "view"
  | "neighbours"
  | "camera"
  | "stationByUser"
>;

/** A restored state without the drawing in progress (drawn again after the store exists). */
function placeOf(r: RestoredState): Omit<RestoredState, "drawing"> {
  return {
    presetId: r.presetId,
    scenario: r.scenario,
    zone: r.zone,
    draw: r.draw,
    roadName: r.roadName,
    roadNote: r.roadNote,
    view: r.view,
    neighbours: r.neighbours,
    camera: r.camera,
    stationByUser: r.stationByUser,
  };
}

/** The plot shape at one point in the undo history (PK-60). Settings (road width, building type,
 * assumptions, station) are not undo steps (spec S6 AC3): undo on the same plot keeps them. Those a
 * new plot resets (road width, station) come back with the plot they belonged to. */
interface ShapeSnapshot {
  presetId: string | null;
  draw: DrawState;
  plot: readonly LngLat[];
  zone: ZoneDetection;
  drawingOver: PlaceBeforeDraw | null;
  /** Per-plot choices: brought back only when undo moves to another plot (see `placeOf`). */
  frontageEdge: number;
  zoneOverride: ZoneCode | null;
  roadName: string | null;
  roadNote: string;
  /** Confirm resets these for the new plot, so going back to another plot brings them back. */
  roadWidthM: number | null;
  roadWidthSource: Scenario["roadWidthSource"];
  nearStation: boolean;
  stationByUser: boolean;
  /** Closure state of the store, so Cancel and place keys stay right after an undo. */
  beforeDraw: AppState | null;
  drawnCount: number;
}

/** The full result for a scenario at once, "Recommend one" included (boot only: interactive
 * changes compare one type per frame, see `compare`). */
function evaluateAll(s: Scenario, zone: ZoneDetection): Evaluation {
  if (s.buildingType !== "recommend") return evaluateScenario(s, zone);
  const results: OkEvaluation[] = [];
  for (const type of RECOMMENDABLE) {
    const result = evaluateScenario(s, zone, type);
    if (result.status === "invalid") return result;
    results.push(result);
  }
  return withRecommendation(results);
}

/** Evaluates on the calling thread, `done` before it returns: tests, and where there are no
 * workers. */
const ON_MAIN_THREAD: Evaluator = {
  offThread: false,
  evaluate: (job, done) => {
    done(evaluateScenario(job.scenario, job.zone, job.type));
  },
};

/** The app starts with no plot (PK-57); `startPresetId` boots on a preset instead, and
 * `restored` on a saved session (PK-58). In the browser `evaluator` runs the engine in a Web
 * Worker (PK-93): boot then shows the plot at once and its result when the worker answers. */
export function createAppStore(
  requestFrame: RequestFrame = browserFrame,
  startPresetId: string | null = null,
  restored: RestoredState | null = null,
  evaluator: Evaluator = browserEvaluator() ?? ON_MAIN_THREAD,
): AppStore {
  const first = startPresetId === null ? null : presetById(startPresetId);
  const place: Omit<RestoredState, "drawing"> =
    (restored && placeOf(restored)) ??
    (first ? { ...EMPTY_PLACE, ...presetPlace(first), view: "3d" } : EMPTY_PLACE);
  const hasPlot = place.scenario.plot.length > 0;
  /** Off the main thread the boot result comes later, like any other (scheduled below). */
  const evaluation =
    hasPlot && !evaluator.offThread ? evaluateAll(place.scenario, place.zone) : null;
  /** Counts drawn plots, so each new one gets its own place key (the carve re-runs). */
  let drawnCount =
    restored && restored.presetId === null && restored.scenario.plot.length > 0 ? 1 : 0;
  const keyOf = (presetId: string | null) => presetId ?? `drawn-${String(drawnCount)}`;
  /** The place the user last clicked a design card on (PK-101): until then each result shows its
   * best design. Cleared whenever the plot changes, so a new plot never inherits a pick. */
  let designPickedOn: string | null = null;
  /** A restored session's saved card, until its first result: a card other than that result's
   * best design was the user's pick; the best one keeps following (the format has no flag). */
  let restoredCard: TypologyId | null = restored ? restored.scenario.selectedDesign : null;
  const forgetPick = () => {
    designPickedOn = null;
    restoredCard = null;
  };
  /** The design card to show for a result: the card shown now (`shown`) when the user picked it on
   * this place, or no design is feasible; else the best one. */
  const designFor = (
    result: Evaluation,
    from: Pick<AppState, "presetId">,
    shown: TypologyId,
  ): TypologyId => {
    if (result.status !== "ok") return shown;
    const best = bestDesign(result.designs)?.typology ?? null;
    if (restoredCard !== null) {
      if (best !== null && best !== restoredCard) designPickedOn = keyOf(from.presetId);
      restoredCard = null;
    }
    if (designPickedOn === keyOf(from.presetId)) return shown;
    return best ?? shown;
  };
  if (evaluation)
    place.scenario = {
      ...place.scenario,
      selectedDesign: designFor(evaluation, place, place.scenario.selectedDesign),
    };
  /** The place before "Draw a plot", restored by Cancel. */
  let beforeDraw: AppState | null = null;
  /** Shape steps to undo / redo (PK-60). */
  let history: History<ShapeSnapshot> = EMPTY_HISTORY;
  /** A corner drag in progress: "started" until its first move is recorded as one step. */
  let drag: "none" | "started" | "recorded" = "none";
  /** Bumped by every input: a comparison still in flight for an older input stops. */
  let run = 0;
  const schedule = () => {
    run += 1;
    frame();
  };

  const store = createStore<AppState>()((set, get) => {
    const update = (patch: Partial<Scenario>) => {
      set((st) => ({ scenario: { ...st.scenario, ...patch } }));
      schedule();
    };
    const flags = () => ({ canUndo: history.past.length > 0, canRedo: history.future.length > 0 });
    /** Which plot a state is on: per-plot choices survive an undo that stays on it. */
    const plotKey = (presetId: string | null, plot: readonly LngLat[], count: number) =>
      presetId ?? (plot.length > 0 ? `drawn-${String(count)}` : "none");
    const snapshot = (): ShapeSnapshot => {
      const st = get();
      return {
        presetId: st.presetId,
        draw: st.draw,
        plot: st.scenario.plot,
        zone: st.zone,
        drawingOver: st.drawingOver,
        frontageEdge: st.scenario.frontageEdge,
        zoneOverride: st.scenario.zoneOverride,
        roadName: st.roadName,
        roadNote: st.roadNote,
        roadWidthM: st.scenario.roadWidthM,
        roadWidthSource: st.scenario.roadWidthSource,
        nearStation: st.scenario.nearStation,
        stationByUser: st.stationByUser,
        beforeDraw,
        drawnCount,
      };
    };
    /** Records the shape before a step. */
    const step = () => {
      history = record(history, snapshot());
      set(flags());
    };
    /** A change to the plot's corners: a drag is one step, recorded on its first change; a change
     * outside a drag is its own. */
    const shapeStep = () => {
      if (drag !== "recorded") step();
      if (drag === "started") drag = "recorded";
    };
    const resetHistory = () => {
      history = EMPTY_HISTORY;
      drag = "none";
    };
    const restore = (to: ShapeSnapshot) => {
      const st = get();
      const samePlot =
        plotKey(to.presetId, to.plot, to.drawnCount) ===
        plotKey(st.presetId, st.scenario.plot, drawnCount);
      const keep = samePlot ? st : null;
      if (!samePlot) forgetPick();
      beforeDraw = to.beforeDraw;
      drawnCount = to.drawnCount;
      drag = "none";
      set({
        presetId: to.presetId,
        draw: to.draw,
        zone: to.zone,
        drawingOver: to.drawingOver,
        roadName: keep ? keep.roadName : to.roadName,
        roadNote: keep ? keep.roadNote : to.roadNote,
        stationByUser: keep ? keep.stationByUser : to.stationByUser,
        scenario: keep
          ? { ...st.scenario, plot: to.plot }
          : {
              ...st.scenario,
              plot: to.plot,
              frontageEdge: to.frontageEdge,
              zoneOverride: to.zoneOverride,
              roadWidthM: to.roadWidthM,
              roadWidthSource: to.roadWidthSource,
              nearStation: to.nearStation,
            },
        comparing: false,
        // Drawing is done top-down.
        ...(to.draw.mode === "drawing" ? { view: "plan" as const } : {}),
        ...(to.plot.length === 0 ? NO_PLOT : {}),
        ...flags(),
      });
      if (to.plot.length > 0) schedule();
      else run += 1;
    };
    const emptyPlot = (draw: DrawState) => {
      run += 1;
      set((st) => ({
        presetId: null,
        scenario: { ...st.scenario, plot: [], zoneOverride: null },
        zone: { status: "reading" },
        draw,
        roadName: null,
        roadNote: "",
        ...NO_PLOT,
        comparing: false,
      }));
    };
    return {
      ...place,
      drawingOver: null,
      viewTarget: null,
      evaluation,
      lastValid: evaluation?.status === "ok" ? evaluation : null,
      lastValidInput:
        evaluation?.status === "ok"
          ? {
              plot: place.scenario.plot,
              presetId: place.presetId,
              placeKey: keyOf(place.presetId),
              roadName: place.roadName ?? "Road",
            }
          : null,
      comparing: hasPlot && evaluator.offThread,
      canUndo: false,
      canRedo: false,
      setPreset: (id) => {
        beforeDraw = null;
        forgetPick();
        resetHistory();
        set({ ...presetPlace(presetById(id)), view: "3d", drawingOver: null, ...flags() });
        schedule();
      },
      setRoadWidth: (metres) => {
        set({ roadNote: "Width set by you." });
        update({
          roadWidthM:
            metres === null ? null : Math.min(ROAD_MAX_M, Math.max(ROAD_MIN_M, Math.round(metres))),
          roadWidthSource: "user",
        });
      },
      setNearStation: (near) => {
        set({ stationByUser: true });
        update({ nearStation: near });
      },
      setBuildingType: (type) => {
        update({ buildingType: type });
      },
      setAssumptions: (patch) => {
        const assumptions = { ...get().scenario.assumptions, ...patch };
        const issues = assumptionIssues({ ...DEFAULT_ASSUMPTIONS, ...assumptions });
        if (issues.length > 0) return issues;
        update({ assumptions });
        return [];
      },
      resetAssumptions: () => {
        update({ assumptions: {} });
      },
      setShowRemoved: (show) => {
        set((st) => ({ scenario: { ...st.scenario, showRemoved: show } }));
      },
      setSelectedDesign: (typology) => {
        designPickedOn = keyOf(get().presetId);
        restoredCard = null;
        set((st) => ({ scenario: { ...st.scenario, selectedDesign: typology } }));
      },
      startDrawing: () => {
        const st = get();
        if (st.draw.mode !== "drawing" || st.draw.corners.length > 0) step();
        if (st.draw.mode !== "drawing") {
          beforeDraw = st;
          set({
            drawingOver: {
              presetId: st.presetId,
              scenario: st.scenario,
              zone: st.zone,
              draw: st.draw,
              roadName: st.roadName,
              roadNote: st.roadNote,
              stationByUser: st.stationByUser,
            },
          });
        }
        emptyPlot({ mode: "drawing", corners: [] });
        set({ view: "plan" });
      },
      addCorner: (corner) => {
        const { draw } = get();
        if (draw.mode !== "drawing" || draw.corners.length >= MAX_CORNERS) return;
        const last = draw.corners.at(-1);
        if (last) {
          const [a, b] = toLocal([last, corner]).local as [[number, number], [number, number]];
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < SAME_CORNER_M) return;
        }
        step();
        set({ draw: { mode: "drawing", corners: [...draw.corners, corner] } });
      },
      // Not mid-drag: the peg under the mouse would leave the stored plot (Stage 9).
      undo: () => {
        if (drag !== "none") return;
        const back = undo(history, snapshot());
        if (!back) return;
        history = back.history;
        restore(back.state);
      },
      redo: () => {
        if (drag !== "none") return;
        const fwd = redo(history, snapshot());
        if (!fwd) return;
        history = fwd.history;
        restore(fwd.state);
      },
      cancelDrawing: () => {
        if (get().draw.mode !== "drawing") return;
        step();
        // The camera stays where the user is: an old search target would fly it away.
        if (beforeDraw) {
          // Building-type and assumption edits made while drawing are kept, not undone.
          const { buildingType, assumptions } = get().scenario;
          const edited =
            buildingType !== beforeDraw.scenario.buildingType ||
            assumptions !== beforeDraw.scenario.assumptions;
          set({
            ...beforeDraw,
            scenario: { ...beforeDraw.scenario, buildingType, assumptions },
            viewTarget: get().viewTarget,
            // The example comes back in 3D (PK-57); a drawn plot stays in Plan, where it was drawn.
            view: beforeDraw.presetId !== null ? "3d" : get().view,
            // Neither is part of the place: the latest camera and neighbours setting stay.
            camera: get().camera,
            neighbours: get().neighbours,
            drawingOver: null,
            comparing: false,
            // beforeDraw carries the flags from when drawing started.
            ...flags(),
          });
          // Re-evaluate the kept edits, or restart a comparison that drawing stopped.
          if (edited || beforeDraw.comparing) schedule();
        } else set({ draw: { mode: "idle" }, drawingOver: null });
        beforeDraw = null;
      },
      confirmDrawing: () => {
        const { draw } = get();
        if (draw.mode !== "drawing" || drawingIssues(draw.corners).length > 0) return;
        step();
        beforeDraw = null;
        drawnCount += 1;
        forgetPick();
        set((st) => ({
          stationByUser: false,
          drawingOver: null,
          draw: { mode: "editing" },
          zone: { status: "reading" },
          roadName: null,
          roadNote: "Reading the road…",
          scenario: {
            ...st.scenario,
            // Three corners become a parallelogram (PK-59); a 4th click replaced the preview.
            plot: closedCorners(draw.corners),
            frontageEdge: 0,
            roadWidthM: null,
            roadWidthSource: "unset",
            zoneOverride: null,
            nearStation: false,
          },
        }));
        schedule();
      },
      adoptPlot: (corners) => {
        if (corners.length < 3 || corners.length > MAX_CORNERS) return;
        step();
        beforeDraw = null;
        drawnCount += 1;
        forgetPick();
        emptyPlot({ mode: "editing" });
        set((st) => ({
          stationByUser: false,
          drawingOver: null,
          roadNote: "Reading the road…",
          view: "plan",
          scenario: {
            ...st.scenario,
            plot: [...corners],
            frontageEdge: 0,
            roadWidthM: null,
            roadWidthSource: "unset",
            zoneOverride: null,
            nearStation: false,
          },
        }));
        schedule();
      },
      moveCorner: (index, corner) => {
        const { plot } = get().scenario;
        if (index < 0 || index >= plot.length) return;
        shapeStep();
        update({ plot: plot.map((c, i) => (i === index ? corner : c)) });
      },
      insertCorner: (edge, corner) => {
        const { draw, scenario } = get();
        const { plot, frontageEdge } = scenario;
        const n = plot.length;
        if (draw.mode !== "editing" || n >= MAX_CORNERS) return;
        if (!Number.isInteger(edge) || edge < 0 || edge >= n) return;
        // Inside a drag (a mid-edge handle dragged out) it joins the drag's one step.
        shapeStep();
        update({
          plot: [...plot.slice(0, edge + 1), corner, ...plot.slice(edge + 1)],
          // The edges after the split one move up by one; the split road edge keeps its first half.
          frontageEdge: frontageEdge > edge ? frontageEdge + 1 : frontageEdge,
        });
      },
      removeCorner: (index) => {
        const { draw, scenario } = get();
        const { plot, frontageEdge: f } = scenario;
        const n = plot.length;
        if (draw.mode !== "editing" || n <= 3) return;
        if (!Number.isInteger(index) || index < 0 || index >= n) return;
        // Inside a drag (a snap that merges two corners) it joins the drag's one step.
        shapeStep();
        // The two edges at the corner merge into one: from corner index−1 to index+1.
        const merged = index === 0 ? n - 2 : index - 1;
        const touches = f === index || f === (index - 1 + n) % n;
        update({
          plot: plot.filter((_, i) => i !== index),
          frontageEdge: touches ? merged : f > index ? f - 1 : f,
        });
      },
      beginCornerDrag: () => {
        drag = "started";
      },
      endCornerDrag: () => {
        drag = "none";
      },
      applySiteAnswers: (a) => {
        const st = get();
        if (st.presetId !== null || a.plot !== st.scenario.plot) return;
        const patch: Partial<Scenario> = {};
        if (a.nearStation !== undefined && !st.stationByUser) patch.nearStation = a.nearStation;
        if (a.frontageEdge !== undefined && a.frontageEdge >= 0)
          patch.frontageEdge = a.frontageEdge;
        if (a.prefill) {
          patch.roadWidthM = a.prefill.roadWidthM;
          patch.roadWidthSource = a.prefill.source;
        }
        set({
          ...(a.zone ? { zone: a.zone } : {}),
          ...(a.roadName !== undefined ? { roadName: a.roadName } : {}),
          ...(a.prefill ? { roadNote: a.prefill.note } : {}),
        });
        update(patch);
      },
      setFrontageEdge: (edge) => {
        const { scenario, presetId } = get();
        const n = scenario.plot.length;
        if (!Number.isInteger(edge) || edge < 0 || edge >= n || edge === scenario.frontageEdge)
          return;
        // A drawn plot's road name and estimate came from the old edge's road (B5).
        if (presetId === null) set({ roadName: null, roadNote: NEW_EDGE_NOTE });
        update({ frontageEdge: edge });
      },
      setZoneOverride: (code) => {
        update({ zoneOverride: code });
      },
      confirmRoadWidth: () => {
        if (get().scenario.roadWidthSource !== "estimate") return;
        set({ roadNote: "Estimate confirmed by you." });
        update({ roadWidthSource: "user" });
      },
      clearPlot: () => {
        const st = get();
        if (st.scenario.plot.length > 0 || st.draw.mode !== "idle") step();
        beforeDraw = null;
        emptyPlot({ mode: "idle" });
        set({ view: "plan", drawingOver: null });
      },
      goTo: (center) => {
        set({ viewTarget: { center }, view: "plan" });
      },
      setView: (view) => {
        set({ view });
      },
      setNeighbours: (mode) => {
        set({ neighbours: mode });
      },
      setCamera: (camera) => {
        set({ camera });
      },
      startOver: () => {
        run += 1;
        beforeDraw = null;
        forgetPick();
        resetHistory();
        set({
          ...EMPTY_PLACE,
          ...flags(),
          ...NO_PLOT,
          drawingOver: null,
          comparing: false,
          viewTarget: { center: START_CENTER },
        });
      },
    };
  });

  const show = (result: Evaluation, from: Pick<AppState, "scenario" | "presetId" | "roadName">) => {
    store.setState(
      result.status === "ok"
        ? {
            evaluation: result,
            lastValid: result,
            lastValidInput: {
              plot: from.scenario.plot,
              presetId: from.presetId,
              placeKey: keyOf(from.presetId),
              roadName: from.roadName ?? "Road",
            },
            // In the same update, so the stage never draws the new result with the old card. The
            // card shown now, not `from`'s: a click while this was evaluating stays.
            scenario: {
              ...store.getState().scenario,
              selectedDesign: designFor(result, from, store.getState().scenario.selectedDesign),
            },
            comparing: false,
          }
        : { evaluation: result, comparing: false },
    );
  };

  /** The comparison started by an off-thread boot (none: 0 is never a run of its own). */
  let bootRun = 0;
  /**
   * The engine failed off the main thread (logged by the evaluator): keep the last result. When
   * it fails on the restored place's own first evaluation, start empty instead, as a restore that
   * throws does on the main thread (PK-58): the bad place is then not saved again.
   */
  const failed = (mine: number) => {
    if (mine === bootRun) {
      console.error("[store] the restored plot could not be evaluated; starting empty");
      store.getState().startOver();
    } else store.setState({ comparing: false });
  };

  /** "Recommend one": one type per frame, so a 100-corner plot never blocks a frame for long
   * (and, off the main thread, one worker job per type). */
  const compare = (from: AppState, mine: number, results: OkEvaluation[]) => {
    const type = RECOMMENDABLE[results.length];
    if (mine !== run || !type) return;
    // Off the main thread the first type takes a while too: say so from the start.
    if (results.length === 0 && evaluator.offThread) store.setState({ comparing: true });
    evaluator.evaluate({ scenario: from.scenario, zone: from.zone, type }, (result) => {
      // An answer for an input that has since changed: the newer comparison shows its own.
      if (mine !== run) return;
      if (result === null) {
        failed(mine);
        return;
      }
      if (result.status === "invalid") {
        show(result, from);
        return;
      }
      results.push(result);
      if (results.length === RECOMMENDABLE.length) {
        show(withRecommendation(results), from);
        return;
      }
      if (results.length === 1) store.setState({ comparing: true });
      requestFrame(() => {
        compare(from, mine, results);
      });
    });
  };

  const frame = createFrameScheduler(() => {
    const current = store.getState();
    // No plot yet (first load, cleared, or still being drawn): nothing to evaluate. Settings
    // changed meanwhile are kept for the next plot, without plot errors (PK-57 Stage 9).
    if (current.scenario.plot.length === 0) return;
    const mine = run;
    if (current.scenario.buildingType === "recommend") compare(current, mine, []);
    else {
      const job = {
        scenario: current.scenario,
        zone: current.zone,
        type: current.scenario.buildingType,
      };
      // Off the main thread the answer takes a while: mark it pending, so a drawing started
      // meanwhile restarts it on Cancel (the Plot card only shows this for "Recommend one").
      if (evaluator.offThread) store.setState({ comparing: true });
      evaluator.evaluate(job, (result) => {
        if (mine !== run) return;
        if (result === null) failed(mine);
        else show(result, current);
      });
    }
  }, requestFrame);

  // Off the main thread nothing was evaluated at boot: start now.
  if (hasPlot && evaluator.offThread) {
    schedule();
    bootRun = run;
  }

  // A drawing in progress when the session was saved: drawn again over the restored place, so
  // Cancel goes back to it as before the refresh.
  if (restored?.drawing) {
    store.getState().startDrawing();
    for (const corner of restored.drawing) store.getState().addCorner(corner);
    // Replaying the saved drawing is not something to undo: the history starts empty.
    history = EMPTY_HISTORY;
    store.setState({ canUndo: false, canRedo: false });
  }

  return store;
}
