// Always-visible assumptions (FR-052, DESIGN §7.3): a collapsed bar pinned to the rail's
// bottom edge, under the Result line, that expands to the full list. "Edit assumptions" opens
// the editor drawer (Story 7).
import { useRef, useState } from "react";
import { useStore } from "zustand";
import { DEFAULT_ASSUMPTIONS, type Assumptions } from "../domain/index.ts";
import type { AppStore } from "../state/store.ts";
import { AssumptionsDrawer } from "./AssumptionsDrawer.tsx";
import styles from "./Rail.module.css";

const FIXED = [
  "Plan 2556 in force",
  "strictest rule wins",
  "FAR bonus off",
  "parking counts as floor area",
  "one road only",
  "site assumed cleared",
  "road assumed straight",
  "neighbour openings assumed on all sides (3 m side setback)",
];

const editable = (a: Assumptions) =>
  `editable defaults: efficiency ${String(Math.round(a.efficiency * 100))} %, condo unit ${String(a.condoUnitM2)} m², hotel room ${String(a.hotelRoomM2)} m², ${String(a.podiumFloors)} podium floors, ${String(a.basementLevels)} basement levels`;

export function AssumptionsLine({ store }: { store: AppStore }) {
  const overrides = useStore(store, (s) => s.scenario.assumptions);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const items = [...FIXED, editable({ ...DEFAULT_ASSUMPTIONS, ...overrides })];
  return (
    <>
      <details className={styles["assumptions"]}>
        <summary
          className={styles["assumptionsBar"]}
        >{`Assumptions (${String(items.length)})`}</summary>
        <ul aria-label="Assumptions" className={styles["assumptionList"]}>
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <button
          ref={opener}
          type="button"
          className={styles["linkButton"]}
          onClick={() => {
            setOpen(true);
          }}
        >
          Edit assumptions
        </button>
      </details>
      {open && (
        <AssumptionsDrawer
          store={store}
          onClose={() => {
            setOpen(false);
            opener.current?.focus();
          }}
        />
      )}
    </>
  );
}
