// Verdict glyphs and words (DESIGN §3 "Status is never shown by colour alone").
import type { Verdict } from "../domain/index.ts";

export const VERDICTS: readonly Verdict[] = ["pass", "fail", "to-settle", "checked-later"];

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
