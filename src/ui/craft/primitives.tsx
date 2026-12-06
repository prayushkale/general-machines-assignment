// PK-54 UI craft pass: small motion primitives shared by the rail, stage, dock and drawers.
// Catalog picks: #1 set-square wordmark, #2 soft blur in, #6 hold button, #7 sliding-pill
// segmented control, #15 thread-drawn drawer edge, #20 ring loader, #25 tooltip with delay.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./craft.module.css";

/** #2 Per-word soft blur-in, played once on mount. The text stays one readable string. */
export function BlurIn({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      <span className={styles["srOnly"]}>{text}</span>
      {words.map((w, i) => (
        <Fragment key={`${String(i)}-${w}`}>
          {i > 0 && <span aria-hidden="true"> </span>}
          <span
            aria-hidden="true"
            className={styles["blurWord"]}
            style={{ "--i": i } as React.CSSProperties}
          >
            {w}
          </span>
        </Fragment>
      ))}
    </>
  );
}

/** #1 Set-square mark: a hairline is drawn, then a drafting set square snaps up onto it. */
export function SetSquareMark() {
  return (
    <svg className={styles["mark"]} width="20" height="18" viewBox="0 0 20 18" aria-hidden="true">
      <line
        className={styles["markLine"]}
        x1="0"
        y1="17"
        x2="20"
        y2="17"
        stroke="currentColor"
        strokeWidth="1.5"
        pathLength={20}
      />
      <path
        className={styles["markSquare"]}
        d="M3 16 L3 2 L17 16 Z M6.5 13 L6.5 9 L10.5 13 Z"
        fill="currentColor"
        fillRule="evenodd"
      />
      <circle className={styles["markPeg"]} cx="17" cy="16" r="1.6" fill="var(--limit)" />
    </svg>
  );
}

/** #7 Segmented control whose selected pill slides between options. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const k = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  return (
    <div
      className={styles["segmented"]}
      role="group"
      aria-label={label}
      style={{ "--n": options.length, "--k": k } as React.CSSProperties}
    >
      <span className={styles["pill"]} aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => {
            onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const HOLD_MS = 650;

/** #6 Hold-to-confirm for destructive actions. A pointer must hold for HOLD_MS; keyboard
 *  activation (Enter / Space) confirms at once, so it stays fully keyboard-accessible. */
export function HoldButton({
  className,
  onConfirm,
  children,
}: {
  className?: string | undefined;
  onConfirm: () => void;
  children: ReactNode;
}) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const done = useRef(false);
  const stop = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      className={[className, styles["hold"]].filter(Boolean).join(" ")}
      data-holding={holding || undefined}
      style={{ "--hold-ms": `${String(HOLD_MS)}ms` } as React.CSSProperties}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        done.current = false;
        setHolding(true);
        setHint(false);
        timer.current = window.setTimeout(() => {
          done.current = true;
          setHolding(false);
          onConfirm();
        }, HOLD_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={(e) => {
        // detail 0 = keyboard or assistive-tech activation: confirm immediately.
        if (e.detail === 0) onConfirm();
        else if (!done.current) setHint(true);
      }}
    >
      {children}
      {hint && <span className={styles["holdHint"]}>· hold</span>}
    </button>
  );
}

/** #15 The law's red thread traces a panel's edge once as it opens (decoration only). */
export function ThreadEdge() {
  return (
    <svg className={styles["thread"]} aria-hidden="true" preserveAspectRatio="none">
      <rect x="0" y="0" width="100%" height="100%" pathLength={1} />
    </svg>
  );
}

/** #20 Small ring loader for status lines. */
export function Ring() {
  return <span className={styles["ring"]} aria-hidden="true" />;
}

// One shared "a tooltip was just open" clock: once any tooltip has shown, the next opens at once.
let lastTipClosed = 0;
const TIP_DELAY_MS = 450;

/** #25 Tooltip with an open delay, instant when moving between controls. Purely visual: the
 *  control keeps its own aria-label. */
export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const show = () => {
    const warm = performance.now() - lastTipClosed < 600;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => {
        setOpen(true);
      },
      warm ? 0 : TIP_DELAY_MS,
    );
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    if (open) lastTipClosed = performance.now();
    setOpen(false);
  };
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  return (
    <span
      className={styles["tipWrap"]}
      onPointerEnter={show}
      onPointerLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {open && (
        <span className={styles["tip"]} aria-hidden="true">
          {text}
        </span>
      )}
    </span>
  );
}

const reduced = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** #4 Thin drum select / #10 rolling stepper: the new value rolls into place like a drum.
 *  `dir` 1 rolls up (value grew), -1 rolls down. No-op without WAAPI or with reduced motion. */
export function rollIn(el: HTMLElement | null, dir: 1 | -1 = 1) {
  if (!el || typeof el.animate !== "function" || reduced()) return;
  el.animate(
    [
      { transform: `perspective(240px) rotateX(${String(dir * 45)}deg)`, opacity: 0.35 },
      { transform: "perspective(240px) rotateX(0deg)", opacity: 1 },
    ],
    { duration: 180, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  );
}

/** #14 Label-maker tags: the label is "printed" left to right (clip-path, 280 ms). Position
 *  transforms stay untouched, so per-frame callout placement keeps working. */
export function printLabel(el: HTMLElement) {
  if (typeof el.animate !== "function" || reduced()) return;
  el.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], {
    duration: 280,
    easing: "steps(8, end)",
  });
}
