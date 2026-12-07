// "Start over" (PK-58 AC3): clears the plot, every setting and the saved session. Asked inline,
// not with window.confirm; the safe answer ("Keep") has focus, and Escape keeps the work too.
import { useEffect, useRef, useState } from "react";
import styles from "./StartOver.module.css";

export function StartOver({ onStartOver }: { onStartOver: () => void }) {
  const [asking, setAsking] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  // Focus follows the question: to "Keep" when it opens, back to "Start over" when it closes.
  // Only on a change: the first render must not take focus from the page.
  const was = useRef(asking);
  useEffect(() => {
    if (was.current === asking) return;
    was.current = asking;
    (asking ? keep : opener).current?.focus();
  }, [asking]);

  const close = () => {
    setAsking(false);
  };

  if (!asking)
    return (
      <button
        ref={opener}
        type="button"
        className={styles["button"]}
        onClick={() => {
          setAsking(true);
        }}
      >
        Start over
      </button>
    );

  return (
    <div
      role="group"
      aria-label="Start over?"
      className={styles["ask"]}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
      }}
    >
      <span className={styles["question"]}>Clear the plot and every setting?</span>
      <button
        type="button"
        className={`${styles["button"] ?? ""} ${styles["danger"] ?? ""}`}
        onClick={() => {
          close();
          onStartOver();
        }}
      >
        Clear all
      </button>
      <button ref={keep} type="button" className={styles["button"]} onClick={close}>
        Keep
      </button>
    </div>
  );
}
