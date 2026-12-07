// Rail: The Cuts (DESIGN §7.3). Cut rows, test rows, To settle rows, then the Result line.
import { useRef, useState } from "react";
import { citationLabel, type Evaluation, type InputIssue, type LimitRow } from "../domain/index.ts";
import { isHighlightKey, type HighlightKey } from "../map/highlight.ts";
import type { OkEvaluation } from "../state/store.ts";
import { fmtLimit, fmtNumber } from "./format.ts";
import styles from "./Rail.module.css";
import { NumberFlow } from "./craft/NumberFlow.tsx";

const GLYPH: Record<LimitRow["kind"], string> = { cut: "✂", test: "⊘", settle: "◐" };
const SKELETON_ROWS = 8;
const GHOST_ROWS = 5;

/** A row under the pointer or focus; `key` null for a row with no envelope face. */
interface Target {
  key: HighlightKey | null;
  row: HTMLButtonElement;
}

interface Props {
  evaluation: Evaluation | null;
  lastValid: OkEvaluation | null;
  /** No plot at all (cleared, or corners not yet confirmed): the Empty state, not loading. */
  noPlot: boolean;
  onOpenRule: (row: LimitRow, opener: HTMLButtonElement) => void;
  showRemoved: boolean;
  onToggleRemoved: (show: boolean) => void;
  /** PK-104: a geometric cut row hovered or focused (its key and element), or null when it is
   *  left, or the row has no envelope face (tests, To settle). */
  onHoverCut?: (key: HighlightKey | null, row: HTMLButtonElement | null) => void;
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

function resultText({ limits, envelope }: OkEvaluation): { figure: string; detail: string } | null {
  // Nothing can be built, whatever the floor-area cap says (DESIGN §8 Cut List, AC5).
  if (envelope.insetPolygon.length === 0) {
    return { figure: "0 m²", detail: "of floor allowed · Setbacks leave no buildable area" };
  }
  const cap = limits.find((r) => r.key === "floor-area");
  const height = limits.find((r) => r.key === "height-plane");
  if (!cap || typeof cap.permitted !== "number") return null;
  const under = cap.op === "<" ? "under " : "";
  const heightText = height?.op === "<" ? "under " : "up to ";
  // The back line only adds information where the plane, not a flat cap, sets the height.
  const back =
    envelope.class === "high" && envelope.backLineHeightM > 0
      ? `, ${fmtNumber(Math.floor(envelope.backLineHeightM + 1e-6))} m at the back`
      : "";
  return {
    figure: `${under}${fmtNumber(cap.permitted)} m²`,
    detail:
      height && typeof height.permitted === "number"
        ? `of floor allowed · ${heightText}${fmtNumber(height.permitted)} m at the street${back}`
        : "of floor allowed",
  };
}

/** What a row shows: a change here is "this rule just changed the answer" (DESIGN §9). */
const shownAs = (row: LimitRow) =>
  `${fmtLimit(row)}|${String(row.governing)}|${String(row.pass)}|${row.note ?? ""}`;

interface Flash {
  from: OkEvaluation | null;
  shown: Map<string, string>;
  changed: Set<string>;
  /** Alternates "a"/"b", so a row that changes on back-to-back results replays its animation. */
  tick: "a" | "b";
}

/** Rows whose shown value differs from the previous result's (none on the first result). Kept
 * in state set during render: React's pattern for remembering the previous props. */
function useChangedRows(lastValid: OkEvaluation | null): Flash {
  const [flash, setFlash] = useState<Flash>({
    from: null,
    shown: new Map(),
    changed: new Set(),
    tick: "b",
  });
  if (!lastValid || lastValid === flash.from) return flash;
  const shown = new Map(lastValid.limits.map((r) => [r.key, shownAs(r)]));
  const changed = new Set<string>();
  if (flash.from) for (const [key, v] of shown) if (flash.shown.get(key) !== v) changed.add(key);
  const next: Flash = { from: lastValid, shown, changed, tick: flash.tick === "a" ? "b" : "a" };
  setFlash(next);
  return next;
}

function IssueList({ issues }: { issues: readonly InputIssue[] }) {
  return (
    <ul>
      {issues.map((i) => (
        <li key={i.code}>{i.message}</li>
      ))}
    </ul>
  );
}

export function CutList({
  evaluation,
  lastValid,
  noPlot,
  onOpenRule,
  showRemoved,
  onToggleRemoved,
  onHoverCut,
}: Props) {
  const flash = useChangedRows(lastValid);
  // Pointer and keyboard focus are tracked apart, so leaving a hovered row hands the leader
  // back to the focused one. The pointer wins while it is on a row (even one with no face).
  const pointer = useRef<Target | null>(null);
  const focus = useRef<Target | null>(null);
  const emit = () => {
    const on = pointer.current ?? focus.current;
    if (on?.key) onHoverCut?.(on.key, on.row);
    else onHoverCut?.(null, null);
  };
  const target = (key: string, row: HTMLButtonElement): Target => ({
    key: isHighlightKey(key) ? key : null,
    row,
  });
  if (noPlot) {
    // DESIGN §8 Cut List Empty (Stage 8 defect D4): a prompt over ghost rows, not a skeleton.
    return (
      <div>
        <p className={styles["sub"]}>Draw a plot to see what the law allows</p>
        <ol className={styles["cuts"]} aria-hidden="true">
          {Array.from({ length: GHOST_ROWS }, (_, i) => (
            <li key={i} className={styles["ghost"]} />
          ))}
        </ol>
      </div>
    );
  }
  if (!lastValid && evaluation?.status === "invalid") {
    // Invalid before any valid result: nothing to keep on screen, so show only the problem.
    // A good shape that only lacks its road width asks for the road (Stage 8 defect D1).
    const has = (prefix: string) => evaluation.issues.some((i) => i.code.startsWith(prefix));
    // Results held only while the zone map is read (Stage 9 A4) are a wait, not a fix.
    const heading = has("PLOT_")
      ? "Fix the plot to see its limits"
      : has("ROAD_WIDTH_") || has("FRONTAGE_")
        ? "Set the road width to see its limits"
        : "Reading the zone to see its limits…";
    return (
      <div className={styles["staleBanner"]} role="alert">
        <strong>{heading}</strong>
        <IssueList issues={evaluation.issues} />
      </div>
    );
  }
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
  const result = resultText(lastValid);
  const noBuildable = lastValid.notices.includes("NO_BUILDABLE_AREA");

  return (
    // `cutList` makes this wrapper box-less, so the sticky Result line below is bounded by the
    // whole rail and sits on the Assumptions bar from the first paint (Stage 8 defect D3).
    <div className={styles["cutList"]}>
      {stale && (
        <div className={styles["staleBanner"]} role="alert">
          <strong>Out of date: fix the plot to update</strong>
          <IssueList issues={evaluation.issues} />
        </div>
      )}
      {noBuildable && !stale && (
        <div className={styles["noAreaBanner"]} role="alert">
          <strong>Setbacks leave no buildable area</strong>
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
                data-cut={row.key}
                data-flash={flash.changed.has(row.key) ? flash.tick : undefined}
                onMouseEnter={(e) => {
                  pointer.current = target(row.key, e.currentTarget);
                  emit();
                }}
                onMouseLeave={() => {
                  pointer.current = null;
                  emit();
                }}
                onFocus={(e) => {
                  focus.current = target(row.key, e.currentTarget);
                  emit();
                }}
                onBlur={() => {
                  focus.current = null;
                  emit();
                }}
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
        <div className={styles["result"]}>
          <div
            className={styles["resultFigures"]}
            role="status"
            aria-live="polite"
            aria-atomic="true"
            aria-label="Result"
          >
            <NumberFlow className={styles["resultFigure"]} value={result.figure} />
            <span className={styles["resultDetail"]}>{result.detail}</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showRemoved}
            className={styles["toggle"]}
            onClick={() => {
              onToggleRemoved(!showRemoved);
            }}
          >
            <span className={styles["toggleTrack"]} aria-hidden="true" />
            Show what the law removes
          </button>
        </div>
      )}
    </div>
  );
}
