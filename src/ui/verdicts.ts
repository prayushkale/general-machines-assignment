// Verdict glyphs and words (DESIGN §3 "Status is never shown by colour alone").
import { VERDICT_ORDER, verdictCounts, type ChecklistItem, type Verdict } from "../domain/index.ts";

/**
 * Verdict bar order (DESIGN §7.5): `22 ✓ · 0 ✕ · 1 ◐ · 4 ○`, but a failing design leads with
 * its fails. Built from VERDICT_ORDER, so every verdict is always listed.
 */
export function barOrder(failing: boolean): Verdict[] {
  const lead: Verdict = failing ? "fail" : "pass";
  const rest = ["pass", ...VERDICT_ORDER.filter((v) => v !== "pass")] as Verdict[];
  return [lead, ...rest.filter((v) => v !== lead)];
}

/** "8 pass, 0 fail, 1 to settle, 4 on drawings": the bar's text for screen readers. */
export function verdictSummary(items: readonly ChecklistItem[]): string {
  const counts = verdictCounts(items);
  return barOrder(counts.fail > 0)
    .map((v) => `${String(counts[v])} ${VERDICT_WORD[v].toLowerCase()}`)
    .join(", ");
}

export const VERDICT_GLYPH: Record<Verdict, string> = {
  pass: "✓",
  fail: "✕",
  "to-settle": "◐",
  "checked-later": "○",
};

export const VERDICT_WORD: Record<Verdict, string> = {
  pass: "Pass",
  fail: "Fail",
  "to-settle": "To settle",
  "checked-later": "On drawings",
};
