// Always-visible assumptions (FR-052, DESIGN §7.3): a collapsed bar pinned to the rail's
// bottom edge, under the Result line, that expands to the full list. Editor: Story 7.
import { DEFAULT_ASSUMPTIONS as A } from "../domain/index.ts";
import styles from "./Rail.module.css";

const ITEMS = [
  "Plan 2556 in force",
  "strictest rule wins",
  "FAR bonus off",
  "parking counts as floor area",
  "one road only",
  "site assumed cleared",
  "road assumed straight",
  "neighbour openings assumed on all sides (3 m side setback)",
  `editable defaults: efficiency ${String(A.efficiency * 100)} %, condo unit ${String(A.condoUnitM2)} m², hotel room ${String(A.hotelRoomM2)} m², ${String(A.podiumFloors)} podium floors, ${String(A.basementLevels)} basement levels`,
];

export function AssumptionsLine() {
  return (
    <details className={styles["assumptions"]}>
      <summary
        className={styles["assumptionsBar"]}
      >{`Assumptions (${String(ITEMS.length)})`}</summary>
      <ul aria-label="Assumptions" className={styles["assumptionList"]}>
        {ITEMS.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </details>
  );
}
