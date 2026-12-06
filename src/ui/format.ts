// Number and value formatting for the rail (DESIGN §11: numbers first, tabular).
import type { LimitRow } from "../domain/index.ts";

export const fmtNumber = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

/** Height rounded DOWN to 0.1 m, so a building under 23 m never reads "23 m" (AC5). */
export const fmtHeight = (m: number) => `${fmtNumber(Math.floor(m * 10 + 1e-9) / 10)} m`;

/** "1 floor", "24 floors". */
export const fmtFloors = (n: number) => `${String(n)} ${n === 1 ? "floor" : "floors"}`;

/** "≤ 64,000 m²", "≥ 6 m", or the row's text value. */
export function fmtLimit(row: LimitRow): string {
  if (typeof row.permitted === "string") return row.permitted;
  const op = row.op === "=" ? "" : `${row.op} `;
  return `${op}${fmtNumber(row.permitted)}${row.unit ? ` ${row.unit}` : ""}`;
}
