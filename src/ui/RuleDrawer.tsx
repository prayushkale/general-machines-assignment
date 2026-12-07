// Rule drawer (DESIGN §7.6): meaning → value → clause → Thai sentence → source page link →
// gazette crop with the sentence boxed (PK-46).
// Focus-trapped; Esc closes; the parent returns focus to the opener (useDrawerKeys).
import { useEffect, useRef } from "react";
import { TRANSLATION_NOTE, clauseIdFor } from "../data/sources/clauses.ts";
import { SOURCES, citationLabel, sourcePageUrl, type LimitRow } from "../domain/index.ts";
import { fmtLimit } from "./format.ts";
import styles from "./Rail.module.css";
import { useDrawerKeys } from "./useDrawerKeys.ts";
import { ThreadEdge } from "./craft/primitives.tsx";
import { Evidence } from "./Evidence.tsx";

interface Props {
  row: LimitRow;
  onClose: () => void;
  /** Opens the Sources drawer at a clause (PK-72); the button is hidden when not given. */
  onOpenSource?: (clauseId: string) => void;
}

export function RuleDrawer({ row, onClose, onOpenSource }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
  }, []);

  useDrawerKeys(panel, onClose);

  const titleId = `rule-${row.key}-title`;
  return (
    <div className={styles["scrim"]} onClick={onClose}>
      <div
        ref={panel}
        className={styles["drawer"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <ThreadEdge />
        <header className={styles["drawerHead"]}>
          <h2 id={titleId} className={styles["cardTitle"]}>
            {row.label}
          </h2>
          <button
            ref={closeButton}
            type="button"
            className={styles["closeButton"]}
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <h3 className={styles["drawerSection"]}>What this means</h3>
        <p>{row.meaning}</p>

        <h3 className={styles["drawerSection"]}>The value</h3>
        <p className={styles["value"]}>{fmtLimit(row)}</p>
        {row.note && <p className={styles["sub"]}>{row.note}</p>}

        <h3 className={styles["drawerSection"]}>The law</h3>
        <ol className={styles["citations"]}>
          {row.citations.map((c, i) => {
            const doc = SOURCES[c.source];
            const archived = Number.isInteger(c.page) && c.page >= 1 && c.page <= doc.pages;
            const clauseId = clauseIdFor(c);
            return (
              // Index too: two definitions can share a source and clause (MR 33 ข้อ 1).
              <li key={`${c.source}-${c.clause}-${String(i)}`} className={styles["citation"]}>
                <p className={styles["clauseRef"]}>{citationLabel(c)}</p>
                {/* Verbatim: the blockquote rule marks the quotation (DESIGN §205), and some
                    sentences already open with a quoted term, so no marks are added. */}
                <blockquote lang="th" className={styles["thai"]}>
                  {c.thai}
                </blockquote>
                <p className={styles["english"]}>{c.english}</p>
                <p className={styles["translationNote"]}>{TRANSLATION_NOTE}</p>
                <div className={styles["citeLinks"]}>
                  {/* Before the page link, so Sources, page link and crop follow reading order. */}
                  {onOpenSource && clauseId && (
                    <button
                      type="button"
                      className={styles["linkButton"]}
                      onClick={() => {
                        onOpenSource(clauseId);
                      }}
                    >
                      Read {citationLabel(c)} in Sources
                    </button>
                  )}
                  {archived ? (
                    <a
                      href={sourcePageUrl(c.source, c.page)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open source document, page {c.page} ↗
                    </a>
                  ) : (
                    <p className={styles["missing"]}>Source page not archived yet</p>
                  )}
                </div>
                {archived && <Evidence citation={c} />}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
