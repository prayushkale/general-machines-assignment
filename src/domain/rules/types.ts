// Rule data types (data-model.md §2). Rules are cited data, not code (Constitution I).

export type SourceId =
  "bkk-plan-2556" | "mr33" | "mr55" | "bma-2544" | "bca-2522" | "monre-eia-2566" | "monre-eia-2568";

export interface SourceDoc {
  id: SourceId;
  /** Short name used in clause chips, e.g. "MR 33". */
  short: string;
  title: string;
  issuer: string;
  /** Where the archived copy was downloaded from. */
  url: string;
  /** Repo path of the archived PDF (docs/research/domain/sources/pdf/…). */
  archivePath: string;
  archiveSha256: string;
  /** Path the app serves the same PDF at (a byte-identical copy in public/). */
  servedPath: string;
  /** PDF page count; every citation page must be within it. */
  pages: number;
}

export interface Citation {
  source: SourceId;
  /** Thai clause label, e.g. "ข้อ 22 para 3(1)". */
  clause: string;
  /** 1-based PDF page index (what `#page=N` opens). */
  page: number;
  /** The operative Thai sentence, verbatim, Thai digits as Arabic digits. */
  thai: string;
  english: string;
}

export type RuleId =
  | "far"
  | "osr"
  | "land-open"
  | "permeable"
  | "mr33-road"
  | "building-class"
  | "height-plane"
  | "setback-high"
  | "setback-low"
  | "far-bonus"
  | "strictest-wins";

export type RuleStatus = "in-force" | "to-settle" | "checked-later";

export interface Rule {
  id: RuleId;
  /** Plain-English name. */
  label: string;
  /** One-sentence plain-English meaning (FR-018). */
  meaning: string;
  citations: readonly [Citation, ...Citation[]];
  status: RuleStatus;
}

export type ZoneCode = "พ.5" | "ย.10";

export type UseKind = "hotel" | "retail" | "office";

/** Use-in-zone road test (FR-015); applied by the design generator in Story 3. */
export interface UseTest {
  use: UseKind;
  /** A use is measured in rooms or in floor area, never both, never neither. */
  threshold: { rooms: number } | { gfaM2: number };
  minRoadM: number;
  stationExempt: true;
  citation: Citation;
}

export interface ZoneRules {
  code: ZoneCode;
  name: string;
  /** Floor area ratio cap (total floor area ÷ land area). */
  far: number;
  /** Open space ratio: open land ÷ total floor area. */
  osr: number;
  /** Share of the required open space that must be planted, permeable ground. */
  permeableShareOfOpen: number;
  useTests: readonly UseTest[];
  /** Citations for far, osr and permeable, in that order. */
  farCitations: readonly [Citation, ...Citation[]];
  osrCitations: readonly [Citation, ...Citation[]];
  permeableCitations: readonly [Citation, ...Citation[]];
  citations: readonly [Citation, ...Citation[]];
}

/** A crop of a citation's source page with the cited sentence boxed (US5, PK-46). */
export interface Evidence {
  /** Path the app serves the crop at (public/evidence/…). */
  src: string;
  /** Crop size in pixels, so the drawer can reserve the box before the image loads. */
  width: number;
  height: number;
  /** True when the box was placed by hand because the text layer did not match the quote. */
  manual: boolean;
}
