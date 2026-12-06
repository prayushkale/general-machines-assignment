// Dock verdict bar (DESIGN §7.5): a segmented 4-colour bar with a glyph and a count per verdict,
// so status never rests on colour alone (DESIGN §3).
import { verdictCounts, type ChecklistItem } from "../domain/index.ts";
import styles from "./VerdictBar.module.css";
import { barOrder, VERDICT_GLYPH, verdictSummary } from "./verdicts.ts";

const VERDICT_COLOUR = {
  pass: "var(--pass)",
  fail: "var(--limit)",
  "to-settle": "var(--settle)",
  "checked-later": "var(--later)",
} as const;

/** conic-gradient stops for the ring: each verdict's share of 360°, in bar order. */
function ringStops(
  order: readonly (keyof typeof VERDICT_COLOUR)[],
  counts: Record<keyof typeof VERDICT_COLOUR, number>,
): string {
  const total = order.reduce((n, v) => n + counts[v], 0) || 1;
  let at = 0;
  return order
    .filter((v) => counts[v] > 0)
    .map((v) => {
      const from = at;
      at += (counts[v] / total) * 360;
      return `${VERDICT_COLOUR[v]} ${from.toFixed(1)}deg ${at.toFixed(1)}deg`;
    })
    .join(", ");
}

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
      {/* #17 Radial progress: one ring, each verdict an arc in bar order (fail first). */}
      <span
        className={styles["ring"]}
        aria-hidden="true"
        style={{ "--arcs": ringStops(order, counts) } as React.CSSProperties}
      />
      <span className={styles["counts"]} aria-hidden="true">
        {countText}
      </span>
    </span>
  );
}
