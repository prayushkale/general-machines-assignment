// Checklist drawer (DESIGN §7.6, §8 Checklist drawer row; T052): a verdict summary, then rows
// grouped Fail → To settle → Pass → On drawings (fails first). Each row: rule · permitted ·
// proposed · verdict · gap, with its readings, note and clause links. Under them, the floor stack
// with a total row equal to the reported total floor area. Out of date: the Cut List's stripe.
import { useEffect, useRef } from "react";
import {
  citationLabel,
  sortChecklist,
  sourcePageUrl,
  type ChecklistItem,
  type Design,
  type Floor,
  type Verdict,
} from "../domain/index.ts";
import styles from "./ChecklistDrawer.module.css";
import { fmtNumber } from "./format.ts";
import rail from "./Rail.module.css";
import { TYPOLOGY_NAMES } from "./typologyNames.ts";
import { useDrawerKeys } from "./useDrawerKeys.ts";
import { VerdictBar } from "./VerdictBar.tsx";
import { VERDICT_GLYPH, VERDICT_WORD } from "./verdicts.ts";

interface Props {
  design: Design;
  /** The input is invalid, so this is the last valid result (DESIGN §8). */
  stale: boolean;
  onClose: () => void;
}

const GROUP_ORDER: readonly Verdict[] = ["fail", "to-settle", "pass", "checked-later"];

const withUnit = (text: string, unit?: string) => (unit ? `${text} ${unit}` : text);

function permittedText(i: ChecklistItem): string {
  if (i.permitted === undefined || !i.op) return "—";
  return withUnit(`${i.op} ${fmtNumber(i.permitted)}`, i.unit);
}

function proposedText(i: ChecklistItem): string {
  if (i.proposed === undefined) return "—";
  // Under-limit values round down, so 22.99 m reads "22.9 m", never "< 23 m, have 23 m".
  const n = i.op === "<" ? Math.floor(i.proposed * 10 + 1e-9) / 10 : i.proposed;
  return withUnit(fmtNumber(n), i.unit);
}

const USE_NAME: Record<Floor["use"], string> = {
  parking: "Parking",
  retail: "Retail",
  office: "Office",
  residential: "Residential",
  hotel: "Hotel",
};

const levelName = (level: number) => (level < 0 ? `B${String(-level)}` : String(level + 1));
const m2 = (n: number) => `${Math.round(n).toLocaleString("en-US")} m²`;

/** A column name shown inside the cell on phones, where each row is a card (aria: the header). */
function CellLabel({ children }: { children: string }) {
  return (
    <span className={styles["cellLabel"]} aria-hidden="true">
      {children}
    </span>
  );
}

function Row({ item }: { item: ChecklistItem }) {
  return (
    <tr>
      <th scope="row" className={styles["rule"]}>
        <span className={styles["label"]}>{item.label}</span>
        {item.knownGap && <span className={styles["gapTag"]}>Known gap</span>}
        {item.readings && (
          <ol className={styles["readings"]}>
            {item.readings.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        )}
        {item.note && <span className={styles["note"]}>{item.note}</span>}
        <span className={styles["clauses"]}>
          {item.citations.map((c, i) => (
            <a
              key={`${c.source}-${c.clause}-${String(i)}`}
              href={sourcePageUrl(c.source, c.page)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {citationLabel(c)} ↗
            </a>
          ))}
        </span>
      </th>
      <td className={styles["num"]}>
        <CellLabel>Permitted</CellLabel>
        {permittedText(item)}
      </td>
      <td className={styles["num"]}>
        <CellLabel>Proposed</CellLabel>
        {proposedText(item)}
      </td>
      <td>
        <span className={styles["verdict"]} data-verdict={item.verdict}>
          <span aria-hidden="true">{VERDICT_GLYPH[item.verdict]}</span> {VERDICT_WORD[item.verdict]}
        </span>
        {item.gap && <span className={styles["gap"]}>{item.gap}</span>}
      </td>
    </tr>
  );
}

export function ChecklistDrawer({ design, stale, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
  }, []);
  useDrawerKeys(panel, onClose);

  const { letter, name } = TYPOLOGY_NAMES[design.typology];
  const sorted = sortChecklist(design.checklist);
  const floors = [...design.floors].sort((a, b) => b.level - a.level);
  const titleId = `checklist-${design.typology}-title`;

  return (
    <div className={rail["scrim"]} onClick={onClose}>
      <div
        ref={panel}
        className={rail["drawer"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <header className={rail["drawerHead"]}>
          <h2 id={titleId} className={rail["cardTitle"]}>
            Checklist: {letter} {name}
          </h2>
          <button ref={closeButton} type="button" className={rail["closeButton"]} onClick={onClose}>
            Close
          </button>
        </header>

        {stale && (
          <div className={rail["staleBanner"]} role="alert">
            <strong>Out of date: fix the plot to update</strong>
          </div>
        )}
        <div className={stale ? styles["stale"] : undefined}>
          <VerdictBar items={design.checklist} />
          {!design.feasible && design.failReason && (
            <p className={styles["failNote"]}>{design.failReason}</p>
          )}

          {GROUP_ORDER.map((v) => {
            const rows = sorted.filter((i) => i.verdict === v);
            if (rows.length === 0) return null;
            const heading = `${VERDICT_WORD[v]} (${String(rows.length)})`;
            return (
              <section key={v}>
                <h3 className={rail["drawerSection"]}>{heading}</h3>
                <table
                  className={`${styles["table"] ?? ""} ${styles["checks"] ?? ""}`}
                  aria-label={VERDICT_WORD[v]}
                >
                  <thead>
                    <tr>
                      <th scope="col">Rule</th>
                      <th scope="col">Permitted</th>
                      <th scope="col">Proposed</th>
                      <th scope="col">Verdict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <Row key={item.key} item={item} />
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })}

          <h3 className={rail["drawerSection"]}>Floor stack</h3>
          <table className={styles["table"]} aria-label="Floor stack">
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">Use</th>
                <th scope="col">Area</th>
              </tr>
            </thead>
            <tbody>
              {floors.map((f) => (
                <tr key={f.level}>
                  <th scope="row">{levelName(f.level)}</th>
                  <td>{USE_NAME[f.use]}</td>
                  <td className={styles["num"]}>{m2(f.areaM2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={styles["total"]}>
                <th scope="row">Total</th>
                <td />
                <td className={styles["num"]}>{m2(design.totalGfaM2)}</td>
              </tr>
            </tfoot>
          </table>
          <p className={styles["stackNote"]}>Rows rounded to the nearest m²; the total is exact.</p>
        </div>
      </div>
    </div>
  );
}
