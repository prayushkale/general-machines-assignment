import styles from "./Disclaimer.module.css";

/** Spec FR-053: exact wording, always visible. */
export const DISCLAIMER_TEXT =
  "Concept feasibility only, not legal or architectural advice. Confirm with the district permit office and a licensed architect.";

export function Disclaimer() {
  return (
    <footer className={styles["footer"]}>
      <p>{DISCLAIMER_TEXT}</p>
    </footer>
  );
}
