// Stage callout layout (DESIGN §7.4): where each chip goes this frame, in stage pixels. Pure, so the
// per-frame overlay code only measures and writes. Chips earlier in the list keep their spot; later
// ones move. Keeps chips inside the stage, off the controls (keep-outs) and off each other.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ChipRequest {
  id: string;
  /** callout: sits right of its anchor on a 12 px leader (left of it if flipped); label: centred. */
  kind: "callout" | "label";
  /** Projected anchor, or null when it is behind the camera. */
  anchor: { x: number; y: number } | null;
  w: number;
  h: number;
}

export interface ChipPlacement {
  /** Top-left corner of the chip. */
  x: number;
  y: number;
  /** A callout drawn to the left of its anchor (leader on its right edge). */
  flipped: boolean;
}

const LEADER = 12; // matches --s-3, the gap between an anchor point and its callout
const MARGIN = 8; // clear space kept from the stage edge
const GAP = 4; // clear space kept between chips

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function layoutChips(
  chips: readonly ChipRequest[],
  bounds: { w: number; h: number },
  keepOut: readonly Rect[],
): Map<string, ChipPlacement | null> {
  const out = new Map<string, ChipPlacement | null>();
  const placed: Rect[] = [...keepOut];
  const fits = (r: Rect) =>
    r.x >= MARGIN && r.x + r.w <= bounds.w - MARGIN && !keepOut.some((k) => overlaps(r, k));

  for (const chip of chips) {
    const { anchor, w, h } = chip;
    if (!anchor) {
      out.set(chip.id, null);
      continue;
    }
    const y0 = anchor.y - h / 2;
    let flipped = false;
    let r: Rect = { x: anchor.x - w / 2, y: y0, w, h };
    if (chip.kind === "callout") {
      r = { ...r, x: anchor.x + LEADER };
      const left: Rect = { ...r, x: anchor.x - LEADER - w };
      if (!fits(r) && fits(left)) {
        r = left;
        flipped = true;
      }
    }
    r.x = clamp(r.x, MARGIN, bounds.w - MARGIN - w);
    r.y = clamp(r.y, MARGIN, bounds.h - MARGIN - h);

    // Step clear of whatever it touches: below first, above if below leaves the stage.
    for (let i = 0; i < 2 * placed.length + 2; i++) {
      const other = placed.find((p) => overlaps({ ...r, x: r.x - GAP, w: w + 2 * GAP }, p));
      if (!other) break;
      const below = other.y + other.h + GAP;
      const above = other.y - GAP - h;
      r.y = below + h <= bounds.h - MARGIN ? below : Math.max(MARGIN, above);
    }

    placed.push(r);
    out.set(chip.id, { x: r.x, y: r.y, flipped });
  }
  return out;
}
