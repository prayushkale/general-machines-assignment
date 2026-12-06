// Rolling digits (catalog pick #13, "Number Flow"): each digit rolls to its new value when the
// number changes. The real text is kept for screen readers and tests; the roll is decoration.
import { useEffect, useRef, useState } from "react";
import styles from "./craft.module.css";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
/** Characters of a formatted number (ASCII digits, separators, units). */
const chars = (v: string) => Array.from({ length: v.length }, (_, i) => v.charAt(i));

export function NumberFlow({
  value,
  className,
}: {
  value: string;
  className?: string | undefined;
}) {
  // First render shows the value at rest; only later changes roll.
  const first = useRef(true);
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setRolling(true);
  }, [value]);

  return (
    <span className={[styles["flow"], className].filter(Boolean).join(" ")}>
      <span className={styles["srOnly"]}>{value}</span>
      <span aria-hidden="true" className={styles["flowDigits"]} data-rolling={rolling || undefined}>
        {chars(value).map((ch, i) => {
          // Keyed from the right, so units stay put when a number gains a digit.
          const pos = value.length - i;
          const d = (DIGITS as readonly string[]).indexOf(ch);
          return d < 0 ? (
            <span key={`c${String(pos)}`}>{ch}</span>
          ) : (
            <span key={`d${String(pos)}`} className={styles["digit"]}>
              <span
                className={styles["reel"]}
                style={{ transform: `translateY(${String(-d * 10)}%)` }}
              >
                {DIGITS.map((n) => (
                  <span key={n}>{n}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
