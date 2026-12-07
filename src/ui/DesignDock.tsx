// Design dock (DESIGN §7.5, §8 Design dock row; T047): three cards, each with a glyph drawn from
// the design's real floors and its figures. A failing design shows its reason and is never
// hidden (FR-036). Selecting a card draws that design in 3D. Compare expands a full table.
import { useState, useSyncExternalStore } from "react";
import type { Design, TypologyId } from "../domain/index.ts";
import { buildProgress, countUp } from "../state/build.ts";
import type { OkEvaluation } from "../state/store.ts";
import { CompareTable } from "./CompareTable.tsx";
import styles from "./DesignDock.module.css";
import { fmtFloors, fmtHeight } from "./format.ts";
import { glyphPolygons } from "./glyph.ts";
import { TYPOLOGY_NAMES } from "./typologyNames.ts";
import { VerdictBar } from "./VerdictBar.tsx";
import { verdictSummary } from "./verdicts.ts";

const EMPTY = "Designs appear once the plot and road are set";
const ALL_FAIL = "No design fits these rules. Each card says why.";
const GLYPH_W = 64;
const GLYPH_H = 48;

interface Props {
  evaluation: OkEvaluation | null;
  selected: TypologyId;
  onSelect: (typology: TypologyId) => void;
  onOpenChecklist?: (typology: TypologyId, opener: HTMLButtonElement) => void;
  /** "Ask ✦" (PK-70): given only when the Worker has a Claude key, so the button is hidden. */
  onOpenAsk?: (opener: HTMLButtonElement) => void;
}

/** Floor area and FAR; `t` < 1 while the build's totals count up (PK-67). */
const gfaText = (d: Design, t = 1) =>
  `${Math.round(countUp(d.totalGfaM2, t)).toLocaleString("en-US")} m² · FAR ${countUp(d.farUsed, t).toFixed(2)}`;
const sizeText = (d: Design) => `${fmtFloors(d.floorsAbove)} · ${fmtHeight(d.heightM)}`;

function Glyph({ design }: { design: Design }) {
  return (
    <svg
      className={styles["glyph"]}
      viewBox={`0 0 ${String(GLYPH_W)} ${String(GLYPH_H)}`}
      aria-hidden="true"
    >
      {glyphPolygons(design, GLYPH_W, GLYPH_H).map((p, i) => (
        <polygon
          key={i}
          points={p.points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
          fill={`var(--use-${p.use})`}
        />
      ))}
    </svg>
  );
}

export function DesignDock({ evaluation, selected, onSelect, onOpenChecklist, onOpenAsk }: Props) {
  const [comparing, setComparing] = useState(false);
  // The totals count up as the cinematic build lands (PK-67); 1 whenever no build plays.
  const totals = useSyncExternalStore(buildProgress.subscribe, () => buildProgress.get().totals);
  if (!evaluation) {
    return (
      <section className={styles["dock"]} aria-label="Designs" data-dock>
        <p className={styles["empty"]}>{EMPTY}</p>
      </section>
    );
  }
  const { designs } = evaluation;
  const allFail = designs.every((d) => !d.feasible);

  return (
    <section className={styles["dock"]} aria-label="Designs" data-dock data-comparing={comparing}>
      {allFail && (
        <p className={styles["headline"]} role="status">
          {ALL_FAIL}
        </p>
      )}
      <div className={styles["row"]}>
        <div className={styles["cards"]}>
          {designs.map((d, i) => {
            const { letter, name } = TYPOLOGY_NAMES[d.typology];
            // The card's name starts with its exact visible text (WCAG 2.5.3 Label in Name) and
            // appends the verdict summary so screen readers hear the full totals and counts.
            const label = d.feasible
              ? `${letter} ${name} ${gfaText(d)} ${sizeText(d)}${d.note ? ` ${d.note}` : ""} (${verdictSummary(d.checklist)})`
              : `${letter} ${name} Fails ${d.failReason ?? ""} (${verdictSummary(d.checklist)})`;
            return (
              <div key={d.typology} className={styles["slot"]}>
                <button
                  type="button"
                  className={styles["card"]}
                  aria-pressed={selected === d.typology}
                  aria-label={label}
                  data-typology={d.typology}
                  data-feasible={d.feasible}
                  style={{ "--i": i } as React.CSSProperties}
                  onClick={() => {
                    onSelect(d.typology);
                  }}
                >
                  <Glyph design={d} />
                  <span className={styles["text"]}>
                    <span className={styles["title"]}>
                      <span className={styles["letter"]}>{letter}</span> <span>{name}</span>
                    </span>{" "}
                    {d.feasible ? (
                      <>
                        <span className={styles["figure"]}>{gfaText(d, totals)}</span>{" "}
                        <span className={styles["figure"]}>{sizeText(d)}</span>
                        {d.note && (
                          <>
                            {" "}
                            <span className={styles["reason"]}>{d.note}</span>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <span className={styles["failTag"]}>✕ Fails</span>{" "}
                        <span className={styles["reason"]}>{d.failReason}</span>
                      </>
                    )}
                  </span>
                </button>
                <div className={styles["verdictRow"]}>
                  <VerdictBar items={d.checklist} />
                </div>
                {onOpenChecklist && (
                  <button
                    type="button"
                    className={styles["checklistButton"]}
                    aria-label={`Checklist for ${letter} ${name}`}
                    onClick={(e) => {
                      onOpenChecklist(d.typology, e.currentTarget);
                    }}
                  >
                    Checklist
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className={styles["compareButton"]}
          aria-expanded={comparing}
          aria-controls="compare-table"
          onClick={() => {
            setComparing((c) => !c);
          }}
        >
          Compare ⇕
        </button>
        {onOpenAsk && (
          <button
            type="button"
            className={styles["compareButton"]}
            aria-label="Ask about this plot"
            onClick={(e) => {
              onOpenAsk(e.currentTarget);
            }}
          >
            Ask ✦
          </button>
        )}
      </div>
      {comparing && (
        <div id="compare-table" className={styles["compareWrap"]}>
          <CompareTable designs={designs} />
        </div>
      )}
    </section>
  );
}
