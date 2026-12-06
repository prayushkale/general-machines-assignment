// Rule drawer (DESIGN §7.6): meaning → value → clause → Thai sentence → source page link.
// Focus-trapped; Esc closes; the parent returns focus to the opener.
import { useEffect, useRef, type KeyboardEvent } from "react";
import { SOURCES, citationLabel, sourcePageUrl, type LimitRow } from "../domain/index.ts";
import { fmtLimit } from "./format.ts";
import styles from "./Rail.module.css";

interface Props {
  row: LimitRow;
  onClose: () => void;
}

export function RuleDrawer({ row, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButton.current?.focus();
  }, []);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !panel.current) return;
    const focusables = panel.current.querySelectorAll<HTMLElement>("a[href], button");
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  const titleId = `rule-${row.key}-title`;
  return (
    <div className={styles["scrim"]} onClick={onClose}>
      <div
        ref={panel}
        className={styles["drawer"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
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
          {row.citations.map((c) => {
            const doc = SOURCES[c.source];
            const archived = c.page >= 1 && c.page <= doc.pages;
            return (
              <li key={`${c.source}-${c.clause}`} className={styles["citation"]}>
                <p className={styles["clauseRef"]}>{citationLabel(c)}</p>
                {/* Verbatim: the blockquote rule marks the quotation (DESIGN §205), and some
                    sentences already open with a quoted term, so no marks are added. */}
                <blockquote lang="th" className={styles["thai"]}>
                  {c.thai}
                </blockquote>
                <p className={styles["sub"]}>{c.english}</p>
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
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
