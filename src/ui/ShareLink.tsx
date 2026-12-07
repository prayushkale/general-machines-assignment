// "Copy link" (PK-44, DESIGN §7.1): copies the scenario's share link and confirms with a short
// "Copied". `LinkNotice` is the toast a damaged link opens with (DESIGN §8 Shared link, Error).
import { useEffect, useRef, useState } from "react";
import styles from "./ShareLink.module.css";

/** How long "Copied" (or "Copy failed") stays on the button. */
const CONFIRM_MS = 2000;
/** The damaged-link toast closes itself after this long. */
const NOTICE_MS = 10_000;

// Async, so a missing `navigator.clipboard` (insecure context, some webviews) rejects instead of
// throwing out of the click handler.
const clipboardCopy = async (text: string) => navigator.clipboard.writeText(text);

type Result = "idle" | "copied" | "failed";
const LABEL: Record<Result, string> = {
  idle: "Copy link",
  copied: "Copied",
  failed: "Copy failed",
};
const SAID: Record<Result, string> = {
  idle: "",
  copied: "Link copied",
  failed: "Could not copy. The link is in the address bar.",
};

export function ShareLink({
  link,
  copy = clipboardCopy,
  disabled = false,
}: {
  /** The link to copy, made at the moment of the click. */
  link: () => string;
  /** Writes to the clipboard; tests pass a stand-in. */
  copy?: (text: string) => Promise<void>;
  /** No plot yet: nothing to share. */
  disabled?: boolean;
}) {
  const [result, setResult] = useState<Result>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const show = (next: Result) => {
    setResult(next);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setResult("idle");
    }, CONFIRM_MS);
  };

  return (
    <>
      <button
        type="button"
        className={styles["button"]}
        aria-label="Copy link"
        disabled={disabled}
        data-result={result}
        onClick={() => {
          // A copy or link that throws at once is a failed copy too, not an uncaught error.
          Promise.resolve()
            .then(() => copy(link()))
            .then(
              () => {
                show("copied");
              },
              (error: unknown) => {
                console.error("[link] could not copy", error);
                show("failed");
              },
            );
        }}
      >
        <svg className={styles["icon"]} viewBox="0 0 20 20" aria-hidden="true">
          {result === "copied" ? (
            <path d="M4.5 10.5l3.5 3.5 7.5-8" />
          ) : (
            <>
              <path d="M8.6 11.4a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1" />
              <path d="M11.4 8.6a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1" />
            </>
          )}
        </svg>
        <span className={styles["label"]}>{LABEL[result]}</span>
      </button>
      <span role="status" className={styles["live"]}>
        {SAID[result]}
      </span>
    </>
  );
}

export function LinkNotice({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, NOTICE_MS);
    return () => {
      clearTimeout(t);
    };
  }, [onClose]);
  return (
    <div role="alert" className={styles["toast"]}>
      <span>{message}</span>
      <button type="button" className={styles["dismiss"]} onClick={onClose}>
        Dismiss
      </button>
    </div>
  );
}
