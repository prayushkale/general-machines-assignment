// Gazette evidence crops (PK-46, US5). Run by a human: `node scripts/evidence/crop.ts`.
// For every citation a rule uses (ruleCitationKeys(), derived from pa5.ts) it finds the cited
// sentence on its PDF page (pdftotext -bbox-layout), renders the page (pdftoppm -r 150), draws a
// box in the --limit red, crops around it and encodes WebP (cwebp) into public/evidence/. It then
// rewrites the EVIDENCE table in src/domain/rules/evidence.ts. Needs poppler and webp (Homebrew);
// CI does not run it, the crops are committed. `manual.json` holds hand-placed boxes, keyed by
// CITES name, for quotes the text layer does not match: PDF points with a top-left origin (as
// `pdftotext -bbox` reports them, y grows downwards). A quote neither found nor placed gets no crop.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CITES } from "../../src/domain/rules/data/citations.ts";
import {
  ruleCitationKeys,
  type CiteKey,
  type EvidenceEntry,
} from "../../src/domain/rules/evidence.ts";
import { SOURCES } from "../../src/domain/rules/sources.ts";
import { locate, parseWords, type Box, type Word } from "./locate.ts";

const DPI = 150;
const PX = DPI / 72; // pixels per PDF point
const PAD_BOX = 3; // points between the words and the box
const CONTEXT = 30; // points of page shown above and below the box
const MARGIN = 14; // points left and right of the text column
const STROKE = 4; // box line width in pixels
const RED = [0xc0, 0x18, 0x2a] as const; // --limit
const MAX_BYTES = 80 * 1024;
const OUT_DIR = "public/evidence";
const TABLE_FILE = "src/domain/rules/evidence.ts";

const manual = JSON.parse(readFileSync("scripts/evidence/manual.json", "utf8")) as Record<
  string,
  { x0: number; y0: number; x1: number; y1: number; why: string }
>;

const tmp = mkdtempSync(join(tmpdir(), "evidence-"));

function pageWords(pdf: string, page: number): { words: Word[]; width: number; height: number } {
  const html = execFileSync(
    "pdftotext",
    ["-f", String(page), "-l", String(page), "-bbox-layout", pdf, "-"],
    { encoding: "utf8", maxBuffer: 1 << 26 },
  );
  const size = /<page width="([\d.]+)" height="([\d.]+)"/u.exec(html);
  if (!size) throw new Error(`${pdf} p.${String(page)}: no page size`);
  return { words: parseWords(html), width: Number(size[1]), height: Number(size[2]) };
}

interface Image {
  width: number;
  height: number;
  data: Buffer;
  offset: number;
}

function renderPage(pdf: string, page: number): Image {
  const base = join(tmp, "page");
  const p = String(page);
  execFileSync("pdftoppm", ["-f", p, "-l", p, "-r", String(DPI), "-singlefile", pdf, base]);
  const data = readFileSync(`${base}.ppm`);
  // Binary PPM header: "P6\n<width> <height>\n255\n".
  const header = /^P6\s+(\d+)\s+(\d+)\s+255\s/u.exec(data.toString("latin1", 0, 64));
  if (!header) throw new Error("unexpected pdftoppm output");
  return {
    width: Number(header[1]),
    height: Number(header[2]),
    data,
    offset: header[0].length,
  };
}

function drawBox(img: Image, x0: number, y0: number, x1: number, y1: number): void {
  const paint = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
    const i = img.offset + (y * img.width + x) * 3;
    img.data[i] = RED[0];
    img.data[i + 1] = RED[1];
    img.data[i + 2] = RED[2];
  };
  for (let t = 0; t < STROKE; t++) {
    for (let x = x0; x <= x1; x++) {
      paint(x, y0 + t);
      paint(x, y1 - t);
    }
    for (let y = y0; y <= y1; y++) {
      paint(x0 + t, y);
      paint(x1 - t, y);
    }
  }
}

function crop(key: CiteKey): EvidenceEntry {
  const c = CITES[key];
  const pdf = SOURCES[c.source].archivePath;
  const { words, width, height } = pageWords(pdf, c.page);
  const hand = manual[key];
  const found: Box | undefined = hand ? { ...hand, exact: false } : locate(words, c.thai);
  if (!found) {
    return { missing: `the quote was not found on ${c.source} p.${String(c.page)}` };
  }
  if (!found.exact && !hand) console.warn(`${key}: matched by head and tail only`);

  const box = {
    x0: found.x0 - PAD_BOX,
    y0: found.y0 - PAD_BOX,
    x1: found.x1 + PAD_BOX,
    y1: found.y1 + PAD_BOX,
  };
  // The text column: words that are not page furniture at the very top or bottom.
  const body = words.filter((w) => w.y0 > height * 0.08 && w.y1 < height * 0.95);
  const colX0 = Math.min(box.x0, ...body.map((w) => w.x0)) - MARGIN;
  const colX1 = Math.max(box.x1, ...body.map((w) => w.x1)) + MARGIN;
  const area = {
    x0: Math.max(0, colX0),
    y0: Math.max(0, box.y0 - CONTEXT),
    x1: Math.min(width, colX1),
    y1: Math.min(height, box.y1 + CONTEXT),
  };

  const img = renderPage(pdf, c.page);
  const px = (v: number) => Math.round(v * PX);
  drawBox(img, px(box.x0), px(box.y0), px(box.x1), px(box.y1));
  const ppm = join(tmp, "boxed.ppm"); // one reused file: full-page PPMs are about 6 MB each
  writeFileSync(ppm, img.data);

  const cropX = px(area.x0);
  const cropY = px(area.y0);
  const cropW = Math.min(img.width - cropX, px(area.x1) - cropX);
  const cropH = Math.min(img.height - cropY, px(area.y1) - cropY);
  const out = `${OUT_DIR}/${key}.webp`;
  for (const q of [70, 60, 50, 40]) {
    execFileSync("cwebp", [
      "-quiet",
      "-q",
      String(q),
      "-crop",
      ...[cropX, cropY, cropW, cropH].map(String),
      ppm,
      "-o",
      out,
    ]);
    if (statSync(out).size < MAX_BYTES) break;
  }
  if (statSync(out).size >= MAX_BYTES) throw new Error(`${out} is over 80 KB`);
  return { src: `/${out.replace(/^public\//u, "")}`, width: cropW, height: cropH, manual: !!hand };
}

mkdirSync(OUT_DIR, { recursive: true });
const table: Partial<Record<CiteKey, EvidenceEntry>> = {};
try {
  for (const key of ruleCitationKeys()) {
    table[key] = crop(key);
    const e = table[key];
    console.log(key, "src" in e ? `${String(e.width)}×${String(e.height)}` : e.missing);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const literal = `export const EVIDENCE: Readonly<Partial<Record<CiteKey, EvidenceEntry>>> = ${JSON.stringify(table, null, 2)};`;
const source = readFileSync(TABLE_FILE, "utf8").replace(
  /(\/\/ <evidence-table>[^\n]*\n)[\s\S]*?(\/\/ <\/evidence-table>)/u,
  (_m, open: string, close: string) => `${open}${literal}\n${close}`,
);
writeFileSync(TABLE_FILE, source);
execFileSync("pnpm", ["exec", "prettier", "--write", TABLE_FILE], { stdio: "inherit" });
