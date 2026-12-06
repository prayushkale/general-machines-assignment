// App state: the Scenario plus the latest evaluation (data-model.md §5). zustand vanilla
// store, so the map layer (Story 2) can subscribe without React.
import { createStore, type StoreApi } from "zustand/vanilla";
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
} from "../domain/index.ts";
import { PRESETS, type Preset } from "./presets.ts";
import { browserFrame, createFrameScheduler, type RequestFrame } from "./scheduler.ts";

export type OkEvaluation = Extract<Evaluation, { status: "ok" }>;

/** Where `lastValid` came from: the plot and preset of the scenario it evaluated. Set in the
 * same update as `lastValid`, so the stage never pairs a new place with an old envelope. */
export interface ValidInput {
  plot: readonly LngLat[];
  presetId: string;
}

export interface AppState {
  presetId: string;
  scenario: Scenario;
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

export function evaluateScenario(s: Scenario): Evaluation {
  return evaluate({
    plotLocal: toLocal(s.plot).local,
    frontageEdge: s.frontageEdge,
    roadWidthM: s.roadWidthM,
    // Zone detection arrives with site data (Story 5); until then every plot is พ.5.
    zone: RULESETS[s.zoneOverride ?? "พ.5"],
    zoneIsWhatIf: false,
    nearStation: s.nearStation,
    buildingType: s.buildingType,
    assumptions: { ...DEFAULT_ASSUMPTIONS, ...s.assumptions },
  });
}

export function createAppStore(requestFrame: RequestFrame = browserFrame): AppStore {
  const first = presetById("ratchadamri");
  const scenario = scenarioFromPreset(first);
  const evaluation = evaluateScenario(scenario);

  const store = createStore<AppState>()((set) => {
    const update = (patch: Partial<Scenario>) => {
      set((st) => ({ scenario: { ...st.scenario, ...patch } }));
      schedule();
    };
    return {
      presetId: first.id,
      scenario,
      evaluation,
      lastValid: evaluation.status === "ok" ? evaluation : null,
      lastValidInput:
        evaluation.status === "ok" ? { plot: scenario.plot, presetId: first.id } : null,
      setPreset: (id) => {
        const p = presetById(id);
        set({ presetId: p.id, scenario: scenarioFromPreset(p) });
        schedule();
      },
      setRoadWidth: (metres) => {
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
    };
  });

  const schedule = createFrameScheduler(() => {
    const { scenario: current, presetId } = store.getState();
    const result = evaluateScenario(current);
    store.setState(
      result.status === "ok"
        ? {
            evaluation: result,
            lastValid: result,
            lastValidInput: { plot: current.plot, presetId },
          }
        : { evaluation: result },
    );
  }, requestFrame);

  return store;
}
