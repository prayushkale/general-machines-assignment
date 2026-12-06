// Dock verdict bar (DESIGN §7.5): a segmented 4-colour bar with a glyph and a count per verdict,
// so status never rests on colour alone (DESIGN §3).
import { verdictCounts, type ChecklistItem } from "../domain/index.ts";
import styles from "./VerdictBar.module.css";
import { VERDICTS, VERDICT_GLYPH, VERDICT_WORD } from "./verdicts.ts";

export function VerdictBar({ items }: { items: readonly ChecklistItem[] }) {
  const counts = verdictCounts(items);
  const label = VERDICTS.map((v) => `${String(counts[v])} ${VERDICT_WORD[v].toLowerCase()}`).join(
    ", ",
  );
  return (
    <span className={styles["verdictBar"]} role="img" aria-label={label}>
      <span className={styles["segments"]} aria-hidden="true">
        {VERDICTS.map((v) =>
          counts[v] > 0 ? (
            <span
              key={v}
              className={styles["segment"]}
              data-verdict={v}
              style={{ flexGrow: counts[v] }}
            />
          ) : null,
        )}
      </span>
      <span className={styles["counts"]} aria-hidden="true">
        {VERDICTS.map((v) => `${String(counts[v])} ${VERDICT_GLYPH[v]}`).join(" · ")}
      </span>
    </span>
  );
}
