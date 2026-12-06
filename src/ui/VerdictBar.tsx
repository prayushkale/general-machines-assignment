// Dock verdict bar (DESIGN §7.5): a segmented 4-colour bar with a glyph and a count per verdict,
// so status never rests on colour alone (DESIGN §3).
import { verdictCounts, type ChecklistItem } from "../domain/index.ts";
import styles from "./VerdictBar.module.css";
import { barOrder, VERDICT_GLYPH, verdictSummary } from "./verdicts.ts";

export function VerdictBar({ items }: { items: readonly ChecklistItem[] }) {
  const counts = verdictCounts(items);
  const order = barOrder(counts.fail > 0);
  // A failing design leads with "✕ 2 fail"; every other count is "n glyph".
  const countText = order
    .map((v) =>
      v === "fail" && counts.fail > 0
        ? `${VERDICT_GLYPH.fail} ${String(counts.fail)} fail`
        : `${String(counts[v])} ${VERDICT_GLYPH[v]}`,
    )
    .join(" · ");
  return (
    <span className={styles["verdictBar"]} role="img" aria-label={verdictSummary(items)}>
      <span className={styles["segments"]} aria-hidden="true">
        {order.map((v) =>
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
        {countText}
      </span>
    </span>
  );
}
