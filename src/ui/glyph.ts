// Mini-axonometric glyph for a dock card (DESIGN §7.5): each floor's footprint, drawn at its top
// in an isometric view, lowest floor first so upper floors paint over lower ones.
import type { Design, FloorUse } from "../domain/index.ts";

export interface GlyphPolygon {
  points: [number, number][];
  use: FloorUse;
  topM: number;
}

const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;
const PAD = 2;

/** Isometric: x east and y north turn to screen right and up the page; z lifts straight up. */
function iso(x: number, y: number, z: number): [number, number] {
  return [(x - y) * COS30, (x + y) * SIN30 * -1 - z];
}

export function glyphPolygons(design: Design, width: number, height: number): GlyphPolygon[] {
  const floors = design.floors.filter((f) => f.level >= 0).sort((a, b) => a.topM - b.topM);
  const raw = floors.flatMap((f) =>
    f.footprint.map((ring) => ({
      use: f.use,
      topM: f.topM,
      // Include the ground point under each vertex so the glyph's frame covers the whole mass.
      top: ring.map(([x, y]) => iso(x, y, f.topM)),
      base: ring.map(([x, y]) => iso(x, y, 0)),
    })),
  );
  const all = raw.flatMap((r) => [...r.top, ...r.base]);
  if (all.length === 0) return [];
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const scale = Math.min(
    (width - 2 * PAD) / (maxX - minX || 1),
    (height - 2 * PAD) / (maxY - minY || 1),
  );
  const offX = (width - (maxX - minX) * scale) / 2;
  const offY = (height - (maxY - minY) * scale) / 2;
  return raw.map((r) => ({
    use: r.use,
    topM: r.topM,
    points: r.top.map(([x, y]): [number, number] => [
      offX + (x - minX) * scale,
      offY + (y - minY) * scale,
    ]),
  }));
}
