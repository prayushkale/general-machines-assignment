// Finds a cited Thai sentence on a PDF page from pdftotext -bbox-layout word boxes (PK-46).
// The ASA PDFs' text layer drops some marks and adds stray spaces, so both sides are
// normalised: no whitespace, quotes or Thai combining marks, Thai digits as Arabic digits.

export interface Word {
  text: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** False when only the quote's head and tail matched (the middle differed). */
  exact: boolean;
}

const THAI_DIGIT_0 = 0x0e50;
// Mai han-akat, the above/below vowels, and the tone and other marks.
const MARKS = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/gu;

export function normalize(s: string): string {
  return s
    .replace(/[\u0E50-\u0E59]/gu, (d) => String(d.charCodeAt(0) - THAI_DIGIT_0))
    .replace(/\u0E33/gu, "\u0E32") // sara am → sara aa (its nikhahit is a dropped mark)
    .replace(MARKS, "")
    .replace(/[\s\u200B\u201C\u201D"\u2018\u2019']/gu, "");
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function parseWords(html: string): Word[] {
  const re =
    /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)<\/word>/gu;
  return [...html.matchAll(re)].map((m) => ({
    text: (m[5] ?? "").replace(/&(\w+);/gu, (e, name: string) => ENTITIES[name] ?? e),
    x0: Number(m[1]),
    y0: Number(m[2]),
    x1: Number(m[3]),
    y1: Number(m[4]),
  }));
}

const ANCHOR = 20;

/**
 * Where the quote's head and tail both appear with a plausible span between them, trying every
 * place the head appears (a stripped head can repeat earlier on the page).
 */
function headTailSpan(page: string, q: string): [number, number] | undefined {
  const head = q.slice(0, ANCHOR);
  const tail = q.slice(-ANCHOR);
  for (let s = page.indexOf(head); s >= 0; s = page.indexOf(head, s + 1)) {
    const t = page.indexOf(tail, s + ANCHOR);
    if (t < 0) return undefined; // no tail after this head, so none after any later head
    const span = t + ANCHOR - s;
    if (span >= 0.8 * q.length && span <= 1.25 * q.length) return [s, t + ANCHOR];
  }
  return undefined;
}

/** The box around the words a quote covers, or undefined when it is not on the page. */
export function locate(words: readonly Word[], quote: string): Box | undefined {
  let page = "";
  const owner: number[] = [];
  words.forEach((word, i) => {
    const n = normalize(word.text);
    page += n;
    for (let k = 0; k < n.length; k++) owner.push(i);
  });
  const q = normalize(quote);
  if (q.length === 0) return undefined;

  let start = page.indexOf(q);
  let end = start + q.length;
  let exact = true;
  if (start < 0) {
    if (q.length < 3 * ANCHOR) return undefined;
    exact = false;
    const span = headTailSpan(page, q);
    if (!span) return undefined;
    [start, end] = span;
  }

  const covered = words.slice(owner[start], (owner[end - 1] ?? 0) + 1);
  return {
    x0: Math.min(...covered.map((c) => c.x0)),
    y0: Math.min(...covered.map((c) => c.y0)),
    x1: Math.max(...covered.map((c) => c.x1)),
    y1: Math.max(...covered.map((c) => c.y1)),
    exact,
  };
}
