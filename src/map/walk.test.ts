// PK-66 (spec 002 S12): street-level walk mode. Where the walk starts (the road edge across from
// the plot, looking at it), how WASD / arrows move and turn the walker, and the zone bounds.
import { describe, expect, it } from "vitest";
import { toLocal, type LngLat, type Vec2 } from "../domain/index.ts";
import {
  lookWalk,
  stepWalk,
  WALK,
  walkCameraRotation,
  walkControlFor,
  walkStart,
  type WalkControl,
  type WalkPose,
} from "./walk.ts";
import { ZONE_BBOX } from "./zone.ts";

const ORIGIN: LngLat = [100.5408, 13.7453];
// A 20 m square, counter-clockwise, in metres east / north of ORIGIN.
const SQUARE: Vec2[] = [
  [0, 0],
  [20, 0],
  [20, 20],
  [0, 20],
];

/** `p` in metres east / north of `from`. */
function offset(from: LngLat, p: LngLat): Vec2 {
  const local = toLocal([from, p]).local;
  const [a = [0, 0], b = [0, 0]] = local;
  return [b[0] - a[0], b[1] - a[1]];
}

const held = (...c: WalkControl[]) => new Set<WalkControl>(c);

describe("walkStart", () => {
  it("stands on the far edge of the road in front of the frontage, looking into the plot", () => {
    // Edge 0 runs west → east along y = 0: the road is to the south, the plot to the north.
    const start = walkStart(ORIGIN, SQUARE, 0, 12);
    expect(start.heading).toBeCloseTo(0, 6);
    const [dx, dy] = offset(ORIGIN, start.at);
    expect(dx).toBeCloseTo(10, 1);
    expect(dy).toBeCloseTo(-12, 1);
  });

  it("faces west across a road along the east edge", () => {
    // Edge 1 runs south → north along x = 20: the road is to the east.
    const start = walkStart(ORIGIN, SQUARE, 1, 8);
    expect(start.heading).toBeCloseTo(270, 6);
    const [dx, dy] = offset(ORIGIN, start.at);
    expect(dx).toBeCloseTo(28, 1);
    expect(dy).toBeCloseTo(10, 1);
  });

  it("stands at least a few metres back when the road width is unknown", () => {
    const [, dy] = offset(ORIGIN, walkStart(ORIGIN, SQUARE, 0, 0).at);
    expect(dy).toBeCloseTo(-WALK.minStandoffM, 1);
  });
});

describe("walk speed (PK-103 AC1)", () => {
  it("walks at 12 m/s, 3× the old 4 m/s, and sprints at 24 m/s", () => {
    expect(WALK.speedMps).toBe(12);
    expect(WALK.sprintMps).toBe(24);
  });

  it("holding sprint walks at the sprint speed", () => {
    const pose: WalkPose = { at: ORIGIN, heading: 0, pitchDeg: 0 };
    const [, dy] = offset(ORIGIN, stepWalk(pose, held("forward", "sprint"), 0.05).at);
    expect(dy).toBeCloseTo(WALK.sprintMps * 0.05, 3);
  });

  it("sprint alone does not move", () => {
    const pose: WalkPose = { at: ORIGIN, heading: 0, pitchDeg: 0 };
    expect(stepWalk(pose, held("sprint"), 0.05)).toEqual(pose);
  });

  it("sprinting is still kept inside the zone's box", () => {
    const [, , e] = ZONE_BBOX;
    let walker: WalkPose = { at: [e - 0.00001, 13.745], heading: 90, pitchDeg: 0 };
    for (let i = 0; i < 100; i += 1) walker = stepWalk(walker, held("forward", "sprint"), 0.05);
    expect(walker.at[0]).toBeLessThanOrEqual(e);
  });
});

describe("walk look (PK-103 AC2 + AC3)", () => {
  const pose: WalkPose = { at: ORIGIN, heading: 0, pitchDeg: 0 };

  it("starts looking level", () => {
    expect(walkStart(ORIGIN, SQUARE, 0, 12).pitchDeg).toBe(0);
  });

  it("dragging right turns right, dragging left turns left, heading kept in [0, 360)", () => {
    const right = lookWalk(pose, 100, 0);
    expect(right.heading).toBeCloseTo(100 * WALK.lookDegPerPx, 6);
    expect(right.at).toEqual(ORIGIN);
    expect(lookWalk(pose, -100, 0).heading).toBeCloseTo(360 - 100 * WALK.lookDegPerPx, 6);
  });

  it("dragging up looks up and down looks down", () => {
    expect(lookWalk(pose, 0, -40).pitchDeg).toBeCloseTo(40 * WALK.lookDegPerPx, 6);
    expect(lookWalk(pose, 0, 40).pitchDeg).toBeCloseTo(-40 * WALK.lookDegPerPx, 6);
  });

  it("clamps the look between -35° (down) and +75° (up)", () => {
    expect(WALK.minPitchDeg).toBe(-35);
    expect(WALK.maxPitchDeg).toBe(75);
    expect(lookWalk(pose, 0, -100_000).pitchDeg).toBe(75);
    expect(lookWalk(pose, 0, 100_000).pitchDeg).toBe(-35);
  });

  it("walking keeps the look, and moves along the ground whatever the pitch", () => {
    const up: WalkPose = { at: ORIGIN, heading: 0, pitchDeg: 60 };
    const next = stepWalk(up, held("forward"), 0.05);
    expect(next.pitchDeg).toBe(60);
    const [, dy] = offset(ORIGIN, next.at);
    expect(dy).toBeCloseTo(WALK.speedMps * 0.05, 3);
  });

  it("turning on the spot keeps the look", () => {
    const up: WalkPose = { at: ORIGIN, heading: 0, pitchDeg: 40 };
    expect(stepWalk(up, held("left"), 0.05).pitchDeg).toBe(40);
  });

  it("R / F (or the look buttons) tilt up and down at a steady rate, within the clamp", () => {
    expect(stepWalk(pose, held("lookUp"), 0.05).pitchDeg).toBeCloseTo(WALK.tiltDegPerS * 0.05, 6);
    expect(stepWalk(pose, held("lookDown"), 0.05).pitchDeg).toBeCloseTo(
      -WALK.tiltDegPerS * 0.05,
      6,
    );
    expect(stepWalk(pose, held("lookUp", "lookDown"), 0.05)).toEqual(pose);
    let walker = pose;
    for (let i = 0; i < 100; i += 1) walker = stepWalk(walker, held("lookUp"), 0.05);
    expect(walker.pitchDeg).toBe(WALK.maxPitchDeg);
    expect(walker.at).toEqual(ORIGIN);
  });

  it("the camera faces the heading, level at pitch 90 and up to 165 looking up", () => {
    expect(walkCameraRotation({ ...pose, heading: 30 })).toEqual({ bearing: 30, pitch: 90 });
    expect(walkCameraRotation({ ...pose, pitchDeg: 75 }).pitch).toBe(165);
    expect(walkCameraRotation({ ...pose, pitchDeg: -35 }).pitch).toBe(55);
  });
});

describe("stepWalk", () => {
  const pose: WalkPose = { at: ORIGIN, heading: 0, pitchDeg: 0 };

  it("does not move with nothing held", () => {
    expect(stepWalk(pose, held(), 0.5)).toEqual(pose);
  });

  // One 50 ms frame.
  const DT = 0.05;

  it("walks forward along the heading and back against it", () => {
    const ahead = stepWalk(pose, held("forward"), DT);
    const [dx, dy] = offset(ORIGIN, ahead.at);
    expect(dx).toBeCloseTo(0, 3);
    expect(dy).toBeCloseTo(WALK.speedMps * DT, 3);

    const east: WalkPose = { at: ORIGIN, heading: 90, pitchDeg: 0 };
    const [bx, by] = offset(ORIGIN, stepWalk(east, held("back"), DT).at);
    expect(bx).toBeCloseTo(-WALK.speedMps * DT, 3);
    expect(by).toBeCloseTo(0, 3);
  });

  it("turns left (anticlockwise) and right (clockwise) on the spot, heading kept in [0, 360)", () => {
    const left = stepWalk(pose, held("left"), DT);
    expect(left.heading).toBeCloseTo(360 - WALK.turnDegPerS * DT, 6);
    expect(left.at).toEqual(ORIGIN);
    expect(stepWalk(pose, held("right"), DT).heading).toBeCloseTo(WALK.turnDegPerS * DT, 6);
  });

  it("opposite keys cancel out", () => {
    expect(stepWalk(pose, held("forward", "back", "left", "right"), 1)).toEqual(pose);
  });

  it("caps a long frame (a background tab) so the walker never leaps", () => {
    const [, dy] = offset(ORIGIN, stepWalk(pose, held("forward"), 5).at);
    expect(dy).toBeCloseTo(WALK.speedMps * WALK.maxStepS, 2);
  });

  it("stays inside the zone's box (AC3)", () => {
    const [w, s, e, n] = ZONE_BBOX;
    let walker: WalkPose = { at: [e - 0.00001, (s + n) / 2], heading: 90, pitchDeg: 0 };
    for (let i = 0; i < 100; i += 1) walker = stepWalk(walker, held("forward"), 0.05);
    expect(walker.at[0]).toBeLessThanOrEqual(e);
    expect(walker.at[0]).toBeGreaterThanOrEqual(w);
    walker = { at: [(w + e) / 2, s], heading: 180, pitchDeg: 0 };
    walker = stepWalk(walker, held("forward"), 0.05);
    expect(walker.at[1]).toBeGreaterThanOrEqual(s);
  });
});

describe("walkControlFor (AC2)", () => {
  it.each([
    ["KeyW", "forward"],
    ["ArrowUp", "forward"],
    ["KeyS", "back"],
    ["ArrowDown", "back"],
    ["KeyA", "left"],
    ["ArrowLeft", "left"],
    ["KeyD", "right"],
    ["ArrowRight", "right"],
    ["Escape", "exit"],
    ["ShiftLeft", "sprint"],
    ["ShiftRight", "sprint"],
    ["KeyR", "lookUp"],
    ["PageUp", "lookUp"],
    ["KeyF", "lookDown"],
    ["PageDown", "lookDown"],
  ])("%s → %s", (code, control) => {
    expect(walkControlFor(code)).toBe(control);
  });

  it("ignores other keys", () => {
    expect(walkControlFor("KeyQ")).toBeNull();
    expect(walkControlFor("Space")).toBeNull();
  });
});
