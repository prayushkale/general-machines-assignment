// Number and value formatting for the rail (DESIGN §11: numbers first, tabular).
import type { LimitRow } from "../domain/index.ts";

export const fmtNumber = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

/** "≤ 64,000 m²", "≥ 6 m", or the row's text value. */
export function fmtLimit(row: LimitRow): string {
  if (typeof row.permitted === "string") return row.permitted;
  const op = row.op === "=" ? "" : `${row.op} `;
  return `${op}${fmtNumber(row.permitted)}${row.unit ? ` ${row.unit}` : ""}`;
}
