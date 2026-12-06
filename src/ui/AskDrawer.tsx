// "Ask about this plot" (PK-70 AC2): a right drawer like the Rule and Checklist drawers. One
// question at a time goes to Claude with the current results; each answer lists the clauses it
// quotes, linked to their source pages.
import { useEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import { citationLabel, sourcePageUrl, type Citation } from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { buildFacts, citedClauses } from "./aiFacts.ts";
import styles from "./AskDrawer.module.css";
import type { Ask, AskResult } from "./askApi.ts";
import rail from "./Rail.module.css";
import { useDrawerKeys } from "./useDrawerKeys.ts";
import { ThreadEdge } from "./craft/primitives.tsx";

const SUGGESTIONS = [
  "Which rule limits the floor area here?",
  "What sets the height limit?",
  "Why do the three designs differ?",
] as const;

interface Props {
  evaluation: OkEvaluation;
  /** The input is invalid, so these are the last valid results (DESIGN §8). */
  stale: boolean;
  ask: Ask;
  onClose: () => void;
}

interface Exchange {
  question: string;
  result: AskResult;
  /** Found when the answer arrived, so its links stay put if the results change later. */
  cited: Citation[];
}

function Answer({ text, cited }: { text: string; cited: Citation[] }) {
  return (
    <>
      {text.split(/\n{2,}/).map((p, i) => (
        <p key={i} className={styles["answer"]}>
          {p}
        </p>
      ))}
      {cited.length > 0 && (
        <ul className={styles["cited"]} aria-label="Clauses cited">
          {cited.map((c) => (
            <li key={citationLabel(c)}>
              <a href={sourcePageUrl(c.source, c.page)} target="_blank" rel="noopener noreferrer">
                {citationLabel(c)} ↗
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function AskDrawer({ evaluation, stale, ask, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const facts = useMemo(() => buildFacts(evaluation), [evaluation]);
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => {
    input.current?.focus();
    // Closing the drawer cancels a question still on its way.
    return () => {
      inFlight.current?.abort();
    };
  }, []);
  useDrawerKeys(panel, onClose);

  async function send(q: string) {
    const text = q.trim();
    if (!text || pending) return;
    setPending(text);
    setQuestion("");
    // A clicked suggestion disappears: keep focus in the drawer, not on the page.
    input.current?.focus();
    const controller = new AbortController();
    inFlight.current = controller;
    const result = await ask(text, facts, controller.signal);
    if (controller.signal.aborted) return;
    const cited = result.ok ? citedClauses(result.answer, evaluation) : [];
    setExchanges((xs) => [...xs, { question: text, result, cited }]);
    setPending(null);
    input.current?.focus();
  }

  function onSubmit(e: SyntheticEvent) {
    e.preventDefault();
    void send(question);
  }

  return (
    <div className={rail["scrim"]} onClick={onClose}>
      <div
        ref={panel}
        className={rail["drawer"]}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ask-title"
        tabIndex={-1}
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <ThreadEdge />
        <header className={rail["drawerHead"]}>
          <h2 id="ask-title" className={rail["cardTitle"]}>
            Ask about this plot
          </h2>
          <button type="button" className={rail["closeButton"]} onClick={onClose}>
            Close
          </button>
        </header>
        <p className={styles["intro"]}>
          Claude answers from this plot&rsquo;s current numbers and the clauses they cite. A concept
          check, not legal advice.
        </p>

        {stale && (
          <div className={rail["staleBanner"]} role="alert">
            <strong>Out of date: fix the plot to update</strong>
          </div>
        )}

        <div className={styles["thread"]} aria-live="polite">
          {exchanges.map((x, i) => (
            <section key={i} className={styles["exchange"]}>
              <h3 className={styles["question"]}>{x.question}</h3>
              {x.result.ok ? (
                <Answer text={x.result.answer} cited={x.cited} />
              ) : (
                // The thread is a polite live region, so this is announced once, without an alert.
                <p className={styles["error"]}>{x.result.error}</p>
              )}
            </section>
          ))}
          {pending && (
            <section className={styles["exchange"]}>
              <h3 className={styles["question"]}>{pending}</h3>
              <p className={styles["working"]}>Claude is reading the rules…</p>
            </section>
          )}
        </div>

        {exchanges.length === 0 && !pending && (
          <div className={styles["suggestions"]}>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className={styles["suggestion"]}
                onClick={() => {
                  void send(s);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <form className={styles["form"]} onSubmit={onSubmit}>
          <label htmlFor="ask-question" className={styles["label"]}>
            Your question
          </label>
          <div className={styles["row"]}>
            <input
              ref={input}
              id="ask-question"
              className={styles["input"]}
              type="text"
              maxLength={500}
              autoComplete="off"
              placeholder="e.g. Could design B go taller?"
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
              }}
            />
            <button type="submit" className={styles["send"]} disabled={pending !== null}>
              {pending ? "Asking…" : "Ask"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
