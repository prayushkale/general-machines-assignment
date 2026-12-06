// First-use step tracker, "missions" (spec 002 § S15 AC1): find a lot → draw it → choose a type
// → watch it build. Steps tick off in any order as they happen; the tracker can be hidden, and
// progress and hiding are saved in localStorage. Deliberately no badges, score or challenge (AC3).
import type { AppState } from "../state/store.ts";
import { START_CENTER } from "../state/store.ts";
import type { LotFinderState } from "./lotFinder.ts";

export const MISSIONS_KEY = "bb:missions:v1";

export const MISSIONS = [
  {
    id: "find",
    label: "Find a lot",
    hint: "Search a place, open “Find an empty lot” or try the example.",
  },
  { id: "draw", label: "Draw it", hint: "Click the plot’s corners on the map, then Confirm." },
  {
    id: "type",
    label: "Choose a type",
    hint: "Pick a building type, or one of the three designs.",
  },
  {
    id: "build",
    label: "Watch it build",
    hint: "The law carves the air, then the floors stack up.",
  },
] as const;

export type MissionId = (typeof MISSIONS)[number]["id"];

export interface MissionsState {
  /** Done steps, in step order. */
  done: readonly MissionId[];
  dismissed: boolean;
}

export interface Missions {
  get: () => MissionsState;
  subscribe: (listener: () => void) => () => void;
  complete: (id: MissionId) => void;
  dismiss: () => void;
}

const IDS: readonly MissionId[] = MISSIONS.map((m) => m.id);
const EMPTY: MissionsState = { done: [], dismissed: false };

function parse(raw: string | null | undefined): MissionsState {
  if (!raw) return EMPTY;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== "object" || v === null) return EMPTY;
    const { done, dismissed } = v as { done?: unknown; dismissed?: unknown };
    const saved = Array.isArray(done) ? done : [];
    return {
      done: IDS.filter((id) => saved.includes(id)),
      dismissed: dismissed === true,
    };
  } catch {
    return EMPTY;
  }
}

export function createMissions(storage: Pick<Storage, "getItem" | "setItem"> | null): Missions {
  const read = () => {
    try {
      return parse(storage?.getItem(MISSIONS_KEY));
    } catch {
      return EMPTY;
    }
  };
  let state = read();
  const listeners = new Set<() => void>();
  const set = (next: MissionsState) => {
    state = next;
    try {
      storage?.setItem(MISSIONS_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("[missions] could not save progress; it lasts for this visit", error);
    }
    for (const l of listeners) l();
  };
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    complete(id) {
      if (state.done.includes(id)) return;
      set({ ...state, done: IDS.filter((m) => m === id || state.done.includes(m)) });
    },
    dismiss() {
      if (!state.dismissed) set({ ...state, dismissed: true });
    },
  };
}

const isHome = (c: readonly number[]) => c[0] === START_CENTER[0] && c[1] === START_CENTER[1];

/** The steps a store change completes. */
export function missionsFromStore(prev: AppState, next: AppState): MissionId[] {
  const out: MissionId[] = [];
  // An example, or a searched place (Start over also flies, but home: that finds nothing).
  const searched =
    next.viewTarget !== prev.viewTarget &&
    next.viewTarget !== null &&
    !isHome(next.viewTarget.center);
  if ((next.presetId !== null && next.presetId !== prev.presetId) || searched) out.push("find");
  // A drawn plot appears or changes while editing: a drawing confirmed, a lot adopted (its
  // corners arrive after the plot is emptied), or a drawn plot edited, which was drawn first.
  const plot = next.scenario.plot;
  if (
    plot !== prev.scenario.plot &&
    plot.length >= 3 &&
    next.presetId === null &&
    next.draw.mode === "editing"
  ) {
    out.push("draw");
  }
  // A type chosen on the same place (a new place may bring its own type with it).
  const samePlace = plot === prev.scenario.plot && next.presetId === prev.presetId;
  if (
    samePlace &&
    plot.length > 0 &&
    (next.scenario.buildingType !== prev.scenario.buildingType ||
      next.scenario.selectedDesign !== prev.scenario.selectedDesign)
  ) {
    out.push("type");
  }
  return out;
}

/** "Find an empty lot" opening is finding a lot. */
export function missionsFromFinder(
  prev: Pick<LotFinderState, "open">,
  next: Pick<LotFinderState, "open">,
): MissionId[] {
  return next.open && !prev.open ? ["find"] : [];
}
