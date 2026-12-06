// Podium + tower (research R7): the podium fills the ground-coverage limit; the tower, at most
// `TOWER_PLATE_SHARE` of the buildable area, sits where it holds the most floor area (toward the
// back, where the plane is highest, unless the plot is shallow).
import { totalArea } from "../geometry/clip.ts";
import {
  above,
  CANDIDATES,
  fits,
  lowestPlane,
  planeRange,
  shrinkToArea,
  type Massing,
  type MassingContext,
} from "./plates.ts";

/** Fixed shape constant (data-model.md Assumptions, not editable). */
export const TOWER_PLATE_SHARE = 0.4;

export function podiumTower(ctx: MassingContext): Massing {
  const podium = ctx.ground;
  const podiumArea = totalArea(podium);
  const plateMax = TOWER_PLATE_SHARE * totalArea(ctx.inset);
  const [hMin, hMax] = planeRange(podium, ctx.plane);
  let best = { score: -1, lo: hMin };
  for (let k = 0; k < CANDIDATES; k++) {
    const lo = hMin + ((hMax - hMin) * k) / CANDIDATES;
    const raw = above(podium, ctx.plane, lo);
    if (raw.length === 0) continue;
    const top = Math.min(lowestPlane(raw, ctx.plane), ctx.capM);
    const floors = Math.max(0, Math.floor((top - ctx.podiumHeightM) / ctx.f2fPrimaryM));
    const podiumGfa = podiumArea * Math.floor(ctx.podiumHeightM / ctx.f2fPrimaryM);
    const score = Math.min(podiumGfa + Math.min(totalArea(raw), plateMax) * floors, ctx.gfaCapM2);
    if (score > best.score + 1e-6) best = { score, lo };
  }
  const tower = shrinkToArea(above(podium, ctx.plane, best.lo), plateMax);
  return { plate: (role, topM) => fits(role === "podium" ? podium : tower, topM, ctx) };
}
