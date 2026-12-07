// Sources drawer (PK-72, spec S18): every clause the app cites, grouped by source document,
// verbatim Thai over its English translation. Same drawer pattern as the Rule drawer (DESIGN
// §7.6): focus-trapped, Esc closes, the parent returns focus to the opener.
import { useEffect, useRef } from "react";
import { TRANSLATION_NOTE, clausesBySource } from "../data/sources/clauses.ts";
import { citationLabel, sourcePageUrl } from "../domain/index.ts";
import styles from "./Rail.module.css";
import own from "./SourcesDrawer.module.css";
import { useDrawerKeys } from "./useDrawerKeys.ts";
import { ThreadEdge } from "./craft/primitives.tsx";

const GROUPS = clausesBySource();

interface Props {
  /** Clause to open at (from a Rule drawer citation); omitted, the drawer opens at the top. */
  focusId?: string | null;
  onClose: () => void;
}

export function SourcesDrawer({ focusId = null, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const target = focusId ? document.getElementById(`clause-${focusId}`) : null;
    if (target) {
      target.scrollIntoView({ block: "start" });
      target.focus({ preventScroll: true });
    } else {
      closeButton.current?.focus();
    }
  }, [focusId]);

  useDrawerKeys(panel, onClose);

  return (
    <div className={styles["scrim"]} onClick={onClose}>
      <div
        ref={panel}
        className={styles["drawer"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sources-title"
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <ThreadEdge />
        <header className={styles["drawerHead"]}>
          <h2 id="sources-title" className={styles["cardTitle"]}>
            Sources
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
        <p className={styles["sub"]}>
          The Thai legal clauses behind every rule, each with an English translation.
        </p>

        {GROUPS.map(({ source, clauses }) => (
          <section key={source.id} aria-labelledby={`source-${source.id}`}>
            {/* PK-100 AC6: the official copy once per document, opening at page 1; each clause
                keeps only its own page link. */}
            <header className={own["docHead"]}>
              <h3 id={`source-${source.id}`} className={own["docTitle"]}>
                <span className={own["docShort"]}>{source.short}</span> {source.title}
              </h3>
              <a
                className={own["official"]}
                href={sourcePageUrl(source.id, 1)}
                // Every header has this link: the document title tells them apart.
                aria-describedby={`source-${source.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Official copy ↗
              </a>
            </header>
            <ol className={styles["citations"]}>
              {clauses.map((c) => (
                <li
                  key={c.id}
                  id={`clause-${c.id}`}
                  tabIndex={-1}
                  aria-current={c.id === focusId ? "true" : undefined}
                  className={[styles["citation"], own["clause"]].join(" ")}
                >
                  <p className={styles["clauseRef"]}>{citationLabel(c)}</p>
                  {/* Verbatim, no added quote marks (see RuleDrawer). */}
                  <blockquote lang="th" className={styles["thai"]}>
                    {c.thai}
                  </blockquote>
                  <p className={styles["english"]}>{c.english}</p>
                  <p className={styles["translationNote"]}>{TRANSLATION_NOTE}</p>
                  <p className={own["links"]}>
                    <a
                      href={sourcePageUrl(c.source, c.page)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open source document, page {c.page} ↗
                    </a>
                  </p>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Rail link under The cuts; the top-bar button is hidden on phones. */
export function SourcesLink({ onOpen }: { onOpen: (opener: HTMLButtonElement) => void }) {
  return (
    <button
      type="button"
      className={[styles["linkButton"], own["railLink"]].join(" ")}
      onClick={(e) => {
        onOpen(e.currentTarget);
      }}
    >
      Read the Thai sources
    </button>
  );
}

/** Top-bar button that opens the drawer at the top. */
export function SourcesButton({ onOpen }: { onOpen: (opener: HTMLButtonElement) => void }) {
  return (
    <button
      type="button"
      className={own["open"]}
      title="The Thai legal clauses behind every rule, with English translations"
      onClick={(e) => {
        onOpen(e.currentTarget);
      }}
    >
      Sources
    </button>
  );
}
