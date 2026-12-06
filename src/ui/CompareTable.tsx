// Compare table (DESIGN §7.5; Story 3 AC1): equal columns, one per design.
import type { Design } from "../domain/index.ts";
import styles from "./DesignDock.module.css";
import { fmtHeight, fmtNumber } from "./format.ts";
import { TYPOLOGY_NAMES } from "./typologyNames.ts";

const m2 = (n: number) => `${Math.round(n).toLocaleString("en-US")} m²`;

/** `always` rows show even when nothing was built; the rest show a dash then (review I6). */
const ROWS: readonly {
  label: string;
  value: (d: Design) => string;
  always?: true;
  /** #18 Paired compare bars: the number the row's bar is drawn from. */
  bar?: (d: Design) => number;
}[] = [
  {
    label: "Result",
    value: (d) => (d.feasible ? "Fits" : (d.failReason ?? "Fails")),
    always: true,
  },
  { label: "Total floor area", value: (d) => m2(d.totalGfaM2), bar: (d) => d.totalGfaM2 },
  { label: "FAR used", value: (d) => d.farUsed.toFixed(2) },
  {
    label: "Floors",
    value: (d) =>
      `${String(d.floorsAbove)}${d.basementLevels > 0 ? ` + ${String(d.basementLevels)} basement` : ""}`,
  },
  { label: "Height", value: (d) => fmtHeight(d.heightM), bar: (d) => d.heightM },
  {
    label: "Units or rooms",
    value: (d) =>
      d.units !== undefined
        ? `${fmtNumber(d.units)} units`
        : d.rooms !== undefined
          ? `${fmtNumber(d.rooms)} rooms`
          : "—",
  },
  {
    label: "Parking required / provided",
    value: (d) => `${fmtNumber(d.parking.required)} / ${fmtNumber(d.parking.provided)}`,
  },
  { label: "Parking floor area", value: (d) => m2(d.parking.areaM2) },
  {
    label: "Parking levels",
    value: (d) =>
      `${String(d.parking.levels)} basement · ${String(d.parking.podiumLevels)} above ground`,
  },
  {
    label: "Open space",
    value: (d) => `${m2(d.openSpace.m2)} (${d.openSpace.pctOfPlot.toFixed(0)} %)`,
  },
];

export function CompareTable({ designs }: { designs: readonly Design[] }) {
  return (
    <table className={styles["compare"]}>
      <thead>
        <tr>
          <th scope="col">
            <span className={styles["visuallyHidden"]}>Figure</span>
          </th>
          {designs.map((d) => (
            <th scope="col" key={d.typology}>
              {TYPOLOGY_NAMES[d.typology].letter} {TYPOLOGY_NAMES[d.typology].name}
              {!d.feasible && <span className={styles["failTag"]}> ✕ fails</span>}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => {
          const bar = row.bar;
          const max = bar ? Math.max(1, ...designs.map(bar)) : 1;
          return (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {designs.map((d, i) => (
                <td key={d.typology}>
                  {row.always || d.floorsAbove > 0 ? row.value(d) : "—"}
                  {bar && d.floorsAbove > 0 && (
                    <span
                      className={styles["compareBar"]}
                      aria-hidden="true"
                      style={{ "--w": bar(d) / max, "--i": i } as React.CSSProperties}
                    />
                  )}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
