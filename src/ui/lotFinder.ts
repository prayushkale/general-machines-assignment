// PK-64 (spec 002 §S10 AC2, AC3): "Find an empty lot". Its own small store, shared by the Plot
// card's button, the stage's card and the map: the lots (loaded once), the order they are stepped
// through (nearest first from the map centre, or from a clicked lot), and where in it we are.
// Not saved with the session, and not part of undo: it only chooses what to look at.
import { createStore, type StoreApi } from "zustand/vanilla";
import type { VacantLoad } from "../data/loaders.ts";
import type { VacantLotCollection } from "../data/schemas.ts";
import { lotCentre, nearestFirst, type VacantLot } from "../data/vacantLots.ts";
import type { LngLat } from "../domain/index.ts";

export interface LotFinderState {
  load: "idle" | "loading" | "ok" | "unavailable";
  lots: VacantLotCollection | null;
  open: boolean;
  /** Indices into `lots.features`, in stepping order. */
  order: readonly number[];
  /** Position in `order`. */
  index: number;
  /** Loads the lots once; later calls wait for (or reuse) the same load. */
  ensureLoaded: () => Promise<void>;
  /** Opens on the lot nearest `centre`. */
  find: (centre: LngLat) => Promise<void>;
  /** Opens on lot `id` (clicked on the map); Next then goes to the lot nearest it. */
  pick: (id: number) => void;
  next: () => void;
  previous: () => void;
  close: () => void;
}

/** The lot on show in `s`, or null. A function of the snapshot it is given, so a listener can
 * compare the previous state's lot with the new one. */
export function selectedLot(s: LotFinderState): VacantLot | null {
  const i = s.order[s.index];
  return s.open && s.lots && i !== undefined ? (s.lots.features[i] ?? null) : null;
}

export type LotFinder = StoreApi<LotFinderState>;

export function createLotFinder(loadLots: () => Promise<VacantLoad>): LotFinder {
  let loading: Promise<void> | null = null;
  return createStore<LotFinderState>()((set, get) => {
    const step = (by: number) => {
      const { order, index, open } = get();
      if (!open || order.length === 0) return;
      set({ index: (index + by + order.length) % order.length });
    };
    return {
      load: "idle",
      lots: null,
      open: false,
      order: [],
      index: 0,
      ensureLoaded: () => {
        // A failed load is tried again on the next "Find an empty lot".
        if (loading && get().load !== "unavailable") return loading;
        set({ load: "loading" });
        loading = loadLots()
          .catch((error: unknown): VacantLoad => ({ status: "unavailable", reason: String(error) }))
          .then((r) => {
            set(r.status === "ok" ? { load: "ok", lots: r.lots } : { load: "unavailable" });
          });
        return loading;
      },
      find: async (centre) => {
        set({ open: true, order: [], index: 0 });
        await get().ensureLoaded();
        const { lots, open } = get();
        // Closed while loading: stay closed.
        if (!open || !lots) return;
        set({ order: nearestFirst(lots, centre), index: 0 });
      },
      pick: (id) => {
        const { lots } = get();
        const at = lots?.features.findIndex((f) => f.properties.id === id) ?? -1;
        const lot = lots?.features[at];
        if (!lots || !lot) return;
        const rest = nearestFirst(lots, lotCentre(lot)).filter((i) => i !== at);
        set({ open: true, order: [at, ...rest], index: 0 });
      },
      next: () => {
        step(1);
      },
      previous: () => {
        step(-1);
      },
      close: () => {
        set({ open: false });
      },
    };
  });
}
