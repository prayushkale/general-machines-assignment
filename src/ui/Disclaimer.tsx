import type { ReactNode } from "react";
import styles from "./Disclaimer.module.css";

/** Spec FR-053: exact wording, always visible. */
export const DISCLAIMER_TEXT =
  "Concept feasibility only, not legal or architectural advice. Confirm with the district permit office and a licensed architect.";

/** The footer strip: the disclaimer, then anything else (the site-data counter, DESIGN §7.4). */
export function Disclaimer({ children }: { children?: ReactNode }) {
  return (
    <footer className={styles["footer"]}>
      <p>{DISCLAIMER_TEXT}</p>
      {children}
    </footer>
  );
}
