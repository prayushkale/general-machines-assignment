// Always-visible assumptions (FR-052, DESIGN §7.3): a collapsed bar pinned to the rail's
// bottom edge, under the Result line, that expands to the full list. "Edit assumptions" opens
// the editor drawer (Story 7).
import { useRef, useState } from "react";
import { useStore } from "zustand";
import {
  ASSUMPTION_FIELDS,
  DEFAULT_ASSUMPTIONS,
  readField,
  shownValue,
  type AssumptionRange,
  type Assumptions,
} from "../domain/index.ts";
import type { AppStore } from "../state/store.ts";
import { AssumptionsDrawer } from "./AssumptionsDrawer.tsx";
import styles from "./Rail.module.css";

const FIXED = [
  "Plan 2556 in force",
  "strictest rule wins",
  "FAR bonus off",
  "parking counts as floor area",
  "one road only (corner and two-road rules are not applied)",
  "site assumed cleared",
  "road assumed straight",
  "neighbour openings assumed on all sides (3 m side setback)",
];

/** Every editable number, formatted as the editor shows it (FR-052; Stage 9 N2, N5). */
function editable(a: Assumptions): string {
  const v = (field: AssumptionRange["field"]) => {
    const r = ASSUMPTION_FIELDS.find((x) => x.field === field);
    return r ? shownValue(r, readField(a, field)) : String(readField(a, field));
  };
  const { f2f: h, mixedSplit: m } = a;
  return [
    `editable defaults: efficiency ${v("efficiency")} %`,
    `condo unit ${v("condoUnitM2")} m²`,
    `hotel room ${v("hotelRoomM2")} m²`,
    `floor-to-floor ${String(h.residential)} m residential, ${String(h.hotel)} m hotel, ${String(h.office)} m office, ${String(h.retail)} m retail, ${String(h.parking)} m parking`,
    `${v("podiumFloors")} podium floors`,
    `${v("basementLevels")} basement levels`,
    `${v("parkingM2PerSpace")} m² parking per space`,
    `mixed use ${String(m.retail)} % retail, ${String(m.office)} % office, ${String(m.residential)} % residential`,
  ].join(", ");
}

export function AssumptionsLine({
  store,
  onEdit,
}: {
  store: AppStore;
  /** When provided (App root), the parent renders AssumptionsDrawer outside the rail sheet so
   * CSS transform on the tablet rail never traps its fixed scrim/drawer. */
  onEdit?: (opener: HTMLButtonElement) => void;
}) {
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
          onClick={(e) => {
            if (onEdit) onEdit(e.currentTarget);
            else setOpen(true);
          }}
        >
          Edit assumptions
        </button>
      </details>
      {!onEdit && open && (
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
