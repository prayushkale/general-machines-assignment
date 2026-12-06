// Stepped terraces (research R7): each floor is the part of the ground footprint where the plane
// allows that floor's top, so the plates hug the sloped envelope and shrink as they rise.
import { above, fits, type Massing, type MassingContext, type Rings } from "./plates.ts";

/** Keeps each plate's vertices clear of the plane despite Clipper's rounding (micrometres). */
const PLANE_MARGIN_M = 1e-5;

export function stepped(ctx: MassingContext): Massing {
  const memo = new Map<number, Rings>();
  return {
    plate: (_role, topM) => {
      if (topM > ctx.capM) return [];
      let rings = memo.get(topM);
      if (rings === undefined) {
        rings = above(ctx.ground, ctx.plane, topM + PLANE_MARGIN_M);
        memo.set(topM, rings);
      }
      return fits(rings, topM, ctx);
    },
  };
}
