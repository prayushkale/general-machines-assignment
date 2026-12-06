// Rail: The Cuts (DESIGN §7.3). Cut rows, test rows, To settle rows, then the Result line.
import { citationLabel, type Evaluation, type LimitRow } from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { fmtLimit, fmtNumber } from "./format.ts";
import styles from "./Rail.module.css";

const GLYPH: Record<LimitRow["kind"], string> = { cut: "✂", test: "⊘", settle: "◐" };
const SKELETON_ROWS = 8;

interface Props {
  evaluation: Evaluation | null;
  lastValid: OkEvaluation | null;
  onOpenRule: (row: LimitRow, opener: HTMLButtonElement) => void;
}

function Verdict({ row }: { row: LimitRow }) {
  if (row.kind === "settle") return <span className={styles["tagSettle"]}>To settle</span>;
  if (row.kind === "test") {
    return row.pass ? (
      <span className={styles["tagPass"]}>Pass</span>
    ) : (
      <span className={styles["tagFail"]}>Fail</span>
    );
  }
  return row.governing ? <span className={styles["tagGoverns"]}>Governs</span> : null;
}

function resultText(limits: readonly LimitRow[]): { figure: string; detail: string } | null {
  const cap = limits.find((r) => r.key === "floor-area");
  const height = limits.find((r) => r.key === "height-plane");
  if (!cap || typeof cap.permitted !== "number") return null;
  const under = cap.op === "<" ? "under " : "";
  return {
    figure: `${under}${fmtNumber(cap.permitted)} m²`,
    detail:
      height && typeof height.permitted === "number"
        ? `of floor allowed · up to ${fmtNumber(height.permitted)} m at the street`
        : "of floor allowed",
  };
}

export function CutList({ evaluation, lastValid, onOpenRule }: Props) {
  if (!lastValid) {
    return (
      <ol className={styles["cuts"]} aria-label="The cuts" aria-busy="true">
        {Array.from({ length: SKELETON_ROWS }, (_, i) => (
          <li key={i} className={styles["skeleton"]} />
        ))}
      </ol>
    );
  }

  const stale = evaluation?.status === "invalid";
  const result = resultText(lastValid.limits);

  return (
    <div className={stale ? styles["stale"] : undefined}>
      {stale && (
        <div className={styles["staleBanner"]} role="alert">
          <strong>Out of date: fix the plot to update</strong>
          <ul>
            {evaluation.issues.map((i) => (
              <li key={i.code}>{i.message}</li>
            ))}
          </ul>
        </div>
      )}
      <ol className={styles["cuts"]} aria-label="The cuts">
        {lastValid.limits.map((row) => {
          const first = row.citations[0];
          return (
            <li key={row.key}>
              <button
                type="button"
                className={styles["row"]}
                onClick={(e) => {
                  onOpenRule(row, e.currentTarget);
                }}
              >
                <span className={styles["glyph"]} aria-hidden="true">
                  {GLYPH[row.kind]}
                </span>
                <span className={styles["rowMain"]}>
                  <span className={styles["rowHead"]}>
                    <span className={styles["rowName"]}>{row.label}</span>
                    <span className={styles["rowValue"]}>{fmtLimit(row)}</span>
                  </span>
                  {row.note && <span className={styles["rowNote"]}>{row.note}</span>}
                  <span className={styles["rowMeta"]}>
                    {first && <span className={styles["clause"]}>{citationLabel(first)}</span>}
                    <Verdict row={row} />
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {result && (
        <div className={styles["result"]} role="status" aria-label="Result">
          <span className={styles["resultFigure"]}>{result.figure}</span>
          <span className={styles["resultDetail"]}>{result.detail}</span>
        </div>
      )}
    </div>
  );
}
