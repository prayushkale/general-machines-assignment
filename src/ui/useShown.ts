// The evaluation as shown with the selected design: its envelope and the rules rows of the class
// it was sized against (viewFor, research R7). The stage and The Cuts both read this, so the drawn
// envelope and the rules table always describe the same class.
import { useMemo } from "react";
import { useStore } from "zustand";
import { viewFor } from "../domain/index.ts";
import type { AppStore } from "../state/store.ts";

export function useShown(store: AppStore) {
  const lastValid = useStore(store, (s) => s.lastValid);
  const selected = useStore(store, (s) => s.scenario.selectedDesign);
  const design = lastValid?.designs.find((d) => d.typology === selected) ?? null;
  const view = useMemo(() => (lastValid ? viewFor(lastValid, design) : null), [lastValid, design]);
  const shown = useMemo(
    () =>
      lastValid && view ? { ...lastValid, envelope: view.envelope, limits: view.limits } : null,
    [lastValid, view],
  );
  return { design, shown, lowRiseByChoice: view?.lowRiseByChoice ?? false };
}
