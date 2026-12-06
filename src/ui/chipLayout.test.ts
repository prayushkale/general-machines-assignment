// Stage callout layout (DESIGN §7.4). Stage 8 defects: D4 (a callout clipped by the stage edge and
// hidden under the north arrow at 375 px) and D2 (the road label touching the street callout).
import { describe, expect, it } from "vitest";
import { layoutChips, type ChipRequest, type Rect } from "./chipLayout.ts";

const STAGE = { w: 1000, h: 600 };
const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const rect = (p: { x: number; y: number }, c: ChipRequest): Rect => ({ ...p, w: c.w, h: c.h });

function place(chips: ChipRequest[], keepOut: Rect[] = [], bounds = STAGE) {
  const out = layoutChips(chips, bounds, keepOut);
  return chips.map((c) => {
    const p = out.get(c.id);
    if (!p) throw new Error(`${c.id} not placed`);
    return { ...p, rect: rect(p, c) };
  });
}

describe("layoutChips", () => {
  it("puts a callout just right of its anchor, centred on it", () => {
    const [p] = place([{ id: "a", kind: "callout", anchor: { x: 400, y: 300 }, w: 120, h: 20 }]);
    expect(p).toMatchObject({ x: 412, y: 290, flipped: false });
  });

  it("centres a label on its anchor", () => {
    const [p] = place([{ id: "r", kind: "label", anchor: { x: 400, y: 300 }, w: 100, h: 20 }]);
    expect(p).toMatchObject({ x: 350, y: 290, flipped: false });
  });

  it("hides a chip whose anchor is behind the camera", () => {
    const out = layoutChips([{ id: "a", kind: "callout", anchor: null, w: 120, h: 20 }], STAGE, []);
    expect(out.get("a")).toBeNull();
  });

  it("D4: flips a callout to the left of its anchor rather than cross the stage edge", () => {
    const bounds = { w: 375, h: 420 };
    const [p] = place(
      [{ id: "back", kind: "callout", anchor: { x: 220, y: 150 }, w: 150, h: 20 }],
      [],
      bounds,
    );
    expect(p?.flipped).toBe(true);
    expect((p?.rect.x ?? 0) + (p?.rect.w ?? 0)).toBeLessThanOrEqual(220);
  });

  it("D4: flips a callout away from a control (the north arrow) inside the stage", () => {
    const north: Rect = { x: 320, y: 120, w: 40, h: 50 };
    const [p] = place(
      [{ id: "back", kind: "callout", anchor: { x: 220, y: 150 }, w: 90, h: 20 }],
      [north],
      { w: 375, h: 420 },
    );
    expect(p?.flipped).toBe(true);
    expect(overlaps(p?.rect as Rect, north)).toBe(false);
  });

  it("keeps every chip inside the stage, even when its anchor is near an edge", () => {
    const [top, left] = place([
      { id: "t", kind: "callout", anchor: { x: 500, y: 2 }, w: 120, h: 20 },
      { id: "l", kind: "label", anchor: { x: 10, y: 400 }, w: 100, h: 20 },
    ]);
    for (const r of [top?.rect, left?.rect] as Rect[]) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(STAGE.w);
      expect(r.y + r.h).toBeLessThanOrEqual(STAGE.h);
    }
  });

  it("D2: moves a later chip clear of an earlier one it would touch, and only just", () => {
    const street: ChipRequest = {
      id: "street",
      kind: "callout",
      anchor: { x: 500, y: 300 },
      w: 150,
      h: 20,
    };
    const road: ChipRequest = {
      id: "road",
      kind: "label",
      anchor: { x: 470, y: 305 },
      w: 100,
      h: 20,
    };
    const [s, r] = place([street, road]);
    expect(s).toMatchObject({ x: 512, y: 290 }); // the earlier chip keeps its spot
    expect(overlaps(s?.rect as Rect, r?.rect as Rect)).toBe(false);
    expect(Math.abs((r?.rect.y ?? 0) - 295)).toBeLessThanOrEqual(road.h + 8);
  });

  it("D2: three chips stacked on one point end up with no overlaps and outside keep-outs", () => {
    const keep: Rect = { x: 600, y: 0, w: 400, h: 60 };
    const chips: ChipRequest[] = [
      { id: "a", kind: "callout", anchor: { x: 300, y: 300 }, w: 160, h: 20 },
      { id: "b", kind: "callout", anchor: { x: 300, y: 300 }, w: 120, h: 20 },
      { id: "c", kind: "label", anchor: { x: 300, y: 300 }, w: 100, h: 20 },
    ];
    const rects = place(chips, [keep]).map((p) => p.rect);
    for (let i = 0; i < rects.length; i++) {
      expect(overlaps(rects[i] as Rect, keep)).toBe(false);
      for (let j = i + 1; j < rects.length; j++) {
        expect(overlaps(rects[i] as Rect, rects[j] as Rect)).toBe(false);
      }
    }
  });
});
