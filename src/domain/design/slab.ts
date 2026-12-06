// Slab (research R7): one bar parallel to the road, `SLAB_DEPTH_M` deep, placed front to back
// where it holds the most floor area. Its height is limited at its road-side edge.
import { totalArea } from "../geometry/clip.ts";
import {
  band,
  CANDIDATES,
  fits,
  lowestPlane,
  planeRange,
  type Massing,
  type MassingContext,
  type Rings,
} from "./plates.ts";

/** Fixed shape constant (data-model.md Assumptions, not editable). */
export const SLAB_DEPTH_M = 20;

export function slab(ctx: MassingContext): Massing {
  const [hMin, hMax] = planeRange(ctx.ground, ctx.plane);
  // The plane rises 2 m per metre away from the road, so the bar spans 2 × depth of height.
  const span = 2 * SLAB_DEPTH_M;
  const last = Math.max(hMin, hMax - span);
  let best: { score: number; rings: Rings } = { score: -1, rings: [] };
  for (let k = 0; k < CANDIDATES; k++) {
    const lo = hMin + ((last - hMin) * k) / (CANDIDATES - 1);
    const rings = band(ctx.ground, ctx.plane, lo, lo + span);
    if (rings.length === 0) continue;
    const top = Math.min(lowestPlane(rings, ctx.plane), ctx.capM);
    const score = Math.min(totalArea(rings) * Math.floor(top / ctx.f2fPrimaryM), ctx.gfaCapM2);
    if (score > best.score + 1e-6) best = { score, rings };
  }
  return { plate: (_role, topM) => fits(best.rings, topM, ctx) };
}
