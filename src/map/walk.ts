// Street-level walk mode (PK-66, spec 002 S12): where the walk starts and how the walker moves.
// Pure maths, no map: maplibre.ts turns a pose into a camera from `walkCameraRotation`.
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { clampToZone } from "./zone.ts";

export const WALK = {
  /** Eye height above the road, metres (AC1). */
  eyeHeightM: 1.6,
  /** Walking speed, metres per second: 3× a real walk, so a block goes by quickly (PK-103 AC1). */
  speedMps: 12,
  /** With Shift held. */
  sprintMps: 24,
  /** Turning speed, degrees per second. */
  turnDegPerS: 90,
  /** With no road width (or a very narrow road) stand this far back, so the frontage is in view. */
  minStandoffM: 6,
  /** A longer frame (a background tab, a stall) moves the walker no further than this. */
  maxStepS: 0.1,
  /** Mouse look: degrees turned per pixel dragged (PK-103 AC3). */
  lookDegPerPx: 0.25,
  /** Look up / down without dragging (R / F, PageUp / PageDown, the look buttons), degrees per
   *  second: WCAG 2.5.7 (PK-103). */
  tiltDegPerS: 45,
  /** How far the walker looks down at the road and up at the towers (PK-103 AC2). */
  minPitchDeg: -35,
  maxPitchDeg: 75,
} as const;

export type WalkControl = "forward" | "back" | "left" | "right" | "sprint" | "lookUp" | "lookDown";

export interface WalkPose {
  /** Where the walker stands. */
  at: LngLat;
  /** Compass degrees the walker faces: 0 = north, clockwise, in [0, 360). */
  heading: number;
  /** Degrees the walker looks up (+) or down (−) from level, in [minPitchDeg, maxPitchDeg]. */
  pitchDeg: number;
}

const RAD = Math.PI / 180;
const wrap = (deg: number) => ((deg % 360) + 360) % 360;

/**
 * Where the walk starts: on the far edge of the road in front of the frontage edge, looking
 * square into the plot. `plot` is counter-clockwise in metres about `origin` (as in the
 * evaluation). An edge that is not on the plot falls back to its centre, facing north.
 */
export function walkStart(
  origin: LngLat,
  plot: readonly Vec2[],
  frontageEdge: number,
  roadWidthM: number,
): WalkPose {
  const a = plot[frontageEdge];
  const b = plot[(frontageEdge + 1) % plot.length];
  const len = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
  if (!a || !b || len === 0) {
    const n = plot.length || 1;
    const cx = plot.reduce((s, p) => s + p[0], 0) / n;
    const cy = plot.reduce((s, p) => s + p[1], 0) / n;
    return { at: toLngLat(origin, [cx, cy]), heading: 0, pitchDeg: 0 };
  }
  // Counter-clockwise ring: the inward normal is the edge direction turned left.
  const nx = -(b[1] - a[1]) / len;
  const ny = (b[0] - a[0]) / len;
  const back = Math.max(roadWidthM, WALK.minStandoffM);
  const at = toLngLat(origin, [(a[0] + b[0]) / 2 - nx * back, (a[1] + b[1]) / 2 - ny * back]);
  return { at: clampToZone(at), heading: wrap(Math.atan2(nx, ny) / RAD), pitchDeg: 0 };
}

/** The pose after `dt` seconds with `held` controls down; never outside the zone's box (AC3). */
export function stepWalk(pose: WalkPose, held: ReadonlySet<WalkControl>, dt: number): WalkPose {
  const s = Math.min(Math.max(dt, 0), WALK.maxStepS);
  const turn = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
  const walk = (held.has("forward") ? 1 : 0) - (held.has("back") ? 1 : 0);
  const tilt = (held.has("lookUp") ? 1 : 0) - (held.has("lookDown") ? 1 : 0);
  if (turn === 0 && walk === 0 && tilt === 0) return pose;
  const heading = wrap(pose.heading + turn * WALK.turnDegPerS * s);
  const pitchDeg = clampPitch(pose.pitchDeg + tilt * WALK.tiltDegPerS * s);
  if (walk === 0) return { ...pose, heading, pitchDeg };
  const d = walk * (held.has("sprint") ? WALK.sprintMps : WALK.speedMps) * s;
  const at = toLngLat(pose.at, [Math.sin(heading * RAD) * d, Math.cos(heading * RAD) * d]);
  return { at: clampToZone(at), heading, pitchDeg };
}

function clampPitch(deg: number): number {
  return Math.min(Math.max(deg, WALK.minPitchDeg), WALK.maxPitchDeg);
}

/** The pose after dragging `dx`, `dy` pixels: right turns right, up looks up (PK-103 AC3). */
export function lookWalk(pose: WalkPose, dx: number, dy: number): WalkPose {
  return {
    ...pose,
    heading: wrap(pose.heading + dx * WALK.lookDegPerPx),
    pitchDeg: clampPitch(pose.pitchDeg - dy * WALK.lookDegPerPx),
  };
}

/** The map camera's rotation for a pose: MapLibre's pitch is 90 looking level, 180 straight up. */
export function walkCameraRotation(pose: WalkPose): { bearing: number; pitch: number } {
  return { bearing: pose.heading, pitch: 90 + pose.pitchDeg };
}

const KEYS: Readonly<Record<string, WalkControl | "exit">> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ShiftLeft: "sprint",
  ShiftRight: "sprint",
  KeyR: "lookUp",
  PageUp: "lookUp",
  KeyF: "lookDown",
  PageDown: "lookDown",
  Escape: "exit",
};

/** What a key does while walking, by `KeyboardEvent.code` (WASD by place, whatever the layout). */
export function walkControlFor(code: string): WalkControl | "exit" | null {
  return KEYS[code] ?? null;
}
