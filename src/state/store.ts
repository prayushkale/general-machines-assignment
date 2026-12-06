// App state: the Scenario plus the latest evaluation (data-model.md §5). zustand vanilla
// store, so the map layer (Story 2) can subscribe without React.
import { createStore, type StoreApi } from "zustand/vanilla";
import { resolveZone, type RoadWidthPrefill } from "../data/siteQueries.ts";
import {
  DEFAULT_ASSUMPTIONS,
  type LngLat,
  RULESETS,
  evaluate,
  toLocal,
  type BuildingType,
  type Evaluation,
  type Scenario,
  type TypologyId,
  type ZoneCode,
} from "../domain/index.ts";
import { PRESETS, type Preset } from "./presets.ts";
import { browserFrame, createFrameScheduler, type RequestFrame } from "./scheduler.ts";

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

/** Drawing (DESIGN §8): corners are clicked in "drawing", dragged in "editing". */
export type DrawState =
  { mode: "idle" } | { mode: "drawing"; corners: readonly LngLat[] } | { mode: "editing" };

/** What the site data says about a drawn plot (src/data/siteQueries.ts). Fields left out are
 * kept: after a corner drag only the zone and station are re-read. */
export interface SiteAnswers {
  /** The plot these answers are for; ignored if the plot has changed since. */
  plot?: readonly LngLat[];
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
  setPreset: (id: string) => void;
  setRoadWidth: (metres: number | null) => void;
  setNearStation: (near: boolean) => void;
  setBuildingType: (type: BuildingType) => void;
  /** "Show what the law removes" (DESIGN §2); display only, part of the shared link. */
  setShowRemoved: (show: boolean) => void;
  /** The design drawn in 3D (US2-5); view only, `evaluate` does not read it. */
  setSelectedDesign: (typology: TypologyId) => void;
  startDrawing: () => void;
  addCorner: (corner: LngLat) => void;
  undoCorner: () => void;
  cancelDrawing: () => void;
  /** Closes the shape; needs at least 3 corners (AC5). */
  confirmDrawing: () => void;
  moveCorner: (index: number, corner: LngLat) => void;
  applySiteAnswers: (answers: SiteAnswers) => void;
  setFrontageEdge: (edge: number) => void;
  /** null: use the detected zone. */
  setZoneOverride: (code: ZoneCode | null) => void;
  /** Accepts an estimated width (research R5): results wait for this. */
  confirmRoadWidth: () => void;
  /** No plot: the stage's empty card (CHK010). */
  clearPlot: () => void;
  goTo: (center: LngLat) => void;
}

export type AppStore = StoreApi<AppState>;

const ROAD_MIN_M = 1;
const ROAD_MAX_M = 200;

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
    nearStation: false,
    buildingType: p.buildingType,
    assumptions: {},
    selectedDesign: "podium-tower",
    showRemoved: true,
  };
}

export function evaluateScenario(
  s: Scenario,
  detection: ZoneDetection = { status: "unavailable" },
): Evaluation {
  const zone = resolveZone(
    detection.status === "known"
      ? { code: detection.code }
      : detection.status === "outside"
        ? null
        : // Still reading, or the zone map failed: a พ.5 what-if, not "outside Bangkok".
          { code: "" },
    s.zoneOverride,
  );
  return evaluate({
    plotLocal: toLocal(s.plot).local,
    frontageEdge: s.frontageEdge,
    // An estimate drives the height and floor-area caps, so results wait until it is confirmed.
    roadWidthM: s.roadWidthSource === "estimate" ? null : s.roadWidthM,
    zone: RULESETS[zone.code],
    zoneIsWhatIf: zone.whatIf,
    outsidePlanArea: zone.outside,
    nearStation: s.nearStation,
    buildingType: s.buildingType,
    assumptions: { ...DEFAULT_ASSUMPTIONS, ...s.assumptions },
  });
}

/** Everything a preset sets besides the scenario. */
function presetPlace(p: Preset) {
  return {
    presetId: p.id,
    scenario: scenarioFromPreset(p),
    zone: { status: "known", code: p.zone } as ZoneDetection,
    draw: { mode: "idle" } as DrawState,
    roadName: p.roadName,
    roadNote: p.roadWidthNote,
  };
}

const NO_PLOT = { evaluation: null, lastValid: null, lastValidInput: null } as const;

export function createAppStore(requestFrame: RequestFrame = browserFrame): AppStore {
  const first = presetById("ratchadamri");
  const place = presetPlace(first);
  const evaluation = evaluateScenario(place.scenario, place.zone);
  /** Counts drawn plots, so each new one gets its own place key (the carve re-runs). */
  let drawnCount = 0;
  /** The place before "Draw a plot", restored by Cancel. */
  let beforeDraw: AppState | null = null;

  const store = createStore<AppState>()((set, get) => {
    const update = (patch: Partial<Scenario>) => {
      set((st) => ({ scenario: { ...st.scenario, ...patch } }));
      schedule();
    };
    const emptyPlot = (draw: DrawState) => {
      set((st) => ({
        presetId: null,
        scenario: { ...st.scenario, plot: [], zoneOverride: null },
        zone: { status: "reading" },
        draw,
        roadName: null,
        roadNote: "",
        ...NO_PLOT,
      }));
    };
    return {
      ...place,
      viewTarget: null,
      evaluation,
      lastValid: evaluation.status === "ok" ? evaluation : null,
      lastValidInput:
        evaluation.status === "ok"
          ? {
              plot: place.scenario.plot,
              presetId: first.id,
              placeKey: first.id,
              roadName: first.roadName,
            }
          : null,
      setPreset: (id) => {
        beforeDraw = null;
        set(presetPlace(presetById(id)));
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
        update({ nearStation: near });
      },
      setBuildingType: (type) => {
        update({ buildingType: type });
      },
      setShowRemoved: (show) => {
        set((st) => ({ scenario: { ...st.scenario, showRemoved: show } }));
      },
      setSelectedDesign: (typology) => {
        set((st) => ({ scenario: { ...st.scenario, selectedDesign: typology } }));
      },
      startDrawing: () => {
        if (get().draw.mode !== "drawing") beforeDraw = get();
        emptyPlot({ mode: "drawing", corners: [] });
      },
      addCorner: (corner) => {
        const { draw } = get();
        if (draw.mode === "drawing")
          set({ draw: { mode: "drawing", corners: [...draw.corners, corner] } });
      },
      undoCorner: () => {
        const { draw } = get();
        if (draw.mode === "drawing")
          set({ draw: { mode: "drawing", corners: draw.corners.slice(0, -1) } });
      },
      cancelDrawing: () => {
        if (get().draw.mode !== "drawing") return;
        if (beforeDraw) set(beforeDraw);
        else set({ draw: { mode: "idle" } });
        beforeDraw = null;
      },
      confirmDrawing: () => {
        const { draw } = get();
        if (draw.mode !== "drawing" || draw.corners.length < 3) return;
        beforeDraw = null;
        drawnCount += 1;
        set((st) => ({
          draw: { mode: "editing" },
          zone: { status: "reading" },
          roadName: null,
          roadNote: "Reading the road…",
          scenario: {
            ...st.scenario,
            plot: draw.corners,
            frontageEdge: 0,
            roadWidthM: null,
            roadWidthSource: "user",
            zoneOverride: null,
            nearStation: false,
          },
        }));
        schedule();
      },
      moveCorner: (index, corner) => {
        const { plot } = get().scenario;
        if (index < 0 || index >= plot.length) return;
        update({ plot: plot.map((c, i) => (i === index ? corner : c)) });
      },
      applySiteAnswers: (a) => {
        const st = get();
        if (st.presetId !== null || (a.plot && a.plot !== st.scenario.plot)) return;
        const patch: Partial<Scenario> = {};
        if (a.nearStation !== undefined) patch.nearStation = a.nearStation;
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
        const n = get().scenario.plot.length;
        if (Number.isInteger(edge) && edge >= 0 && edge < n) update({ frontageEdge: edge });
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
        beforeDraw = null;
        emptyPlot({ mode: "idle" });
      },
      goTo: (center) => {
        set({ viewTarget: { center } });
      },
    };
  });

  const schedule = createFrameScheduler(() => {
    const { scenario: current, presetId, zone, roadName } = store.getState();
    const result = evaluateScenario(current, zone);
    store.setState(
      result.status === "ok"
        ? {
            evaluation: result,
            lastValid: result,
            lastValidInput: {
              plot: current.plot,
              presetId,
              placeKey: presetId ?? `drawn-${String(drawnCount)}`,
              roadName: roadName ?? "Road",
            },
          }
        : { evaluation: result },
    );
  }, requestFrame);

  return store;
}
