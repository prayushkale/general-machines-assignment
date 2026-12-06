// Source registry: mirrors docs/research/domain/SOURCES.md rows 03–07.
// sha256 values match the archived files; sources.test.ts re-checks them (G9).
import type { SourceDoc, SourceId } from "./types.ts";

const ARCHIVE = "docs/research/domain/sources/pdf";

function doc(d: Omit<SourceDoc, "archivePath" | "servedPath"> & { file: string }): SourceDoc {
  const { file, ...rest } = d;
  return { ...rest, archivePath: `${ARCHIVE}/${file}`, servedPath: `/sources/${file}` };
}

export const SOURCES: Readonly<Record<SourceId, SourceDoc>> = {
  "bkk-plan-2556": doc({
    id: "bkk-plan-2556",
    short: "Plan 2556",
    title: "Bangkok Comprehensive Plan B.E. 2556 (Ministerial Regulation)",
    issuer: "Ministry of Interior, Royal Gazette vol. 130 pt. 41 ก",
    url: "https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf",
    file: "bkk-comprehensive-plan-2556-gazette.pdf",
    archiveSha256: "2c7d597c97aed67c4ef82d500ad06a4997a278b7ea695d8d4bf1a7166d89e56d",
    pages: 82,
  }),
  mr33: doc({
    id: "mr33",
    short: "MR 33",
    title: "Ministerial Regulation No. 33 (B.E. 2535), high-rise and extra-large buildings",
    issuer: "Ministry of Interior",
    url: "https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf",
    file: "mr33-2535-consolidated-asa.pdf",
    archiveSha256: "2eba308ef7a92b745eb2c753ccdfb2ed32b2083f27da027786454cb103c7d47b",
    pages: 14,
  }),
  mr55: doc({
    id: "mr55",
    short: "MR 55",
    title: "Ministerial Regulation No. 55 (B.E. 2543), general building rules",
    issuer: "Ministry of Interior",
    url: "https://download.asa.or.th/03media/04law/cba/mr/mr43-55-upd68.pdf",
    file: "mr55-2543-consolidated-asa.pdf",
    archiveSha256: "0ad89f2d5527339bd911ef67d16a68c88270ccec3f5810ff9cea524c467f8ddb",
    pages: 12,
  }),
  "bma-2544": doc({
    id: "bma-2544",
    short: "BMA 2544",
    title: "Bangkok Building Control Ordinance B.E. 2544",
    issuer: "Bangkok Metropolitan Administration",
    url: "https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf",
    file: "bma-building-control-ordinance-2544-asa.pdf",
    archiveSha256: "00c093149488d5c36e9c772a3d22342d20f7caa2af9aa4a44505c4007cb46df5",
    pages: 34,
  }),
  "bca-2522": doc({
    id: "bca-2522",
    short: "BCA 2522",
    title: "Building Control Act B.E. 2522",
    issuer: "Parliament of Thailand",
    url: "https://download.asa.or.th/03media/04law/cba/cba22-upd60.pdf",
    file: "building-control-act-2522-consolidated-asa.pdf",
    archiveSha256: "38282dd04585926cddea453068dd9a0ff5c97fbd823deefec8130c4120f90946",
    pages: 28,
  }),
};

/** "MR 33 ข้อ 4": the clause chip text. */
export function citationLabel(c: { source: SourceId; clause: string }): string {
  return `${SOURCES[c.source].short} ${c.clause}`;
}

/** URL of a source page, for the "Open source document, page N" link. */
export function sourcePageUrl(source: SourceId, page: number): string {
  return `${SOURCES[source].servedPath}#page=${String(page)}`;
}
