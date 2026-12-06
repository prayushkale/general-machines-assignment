// PK-66 (spec 002 S12): street-level walk mode. Where the walk starts (the road edge across from
// the plot, looking at it), how WASD / arrows move and turn the walker, and the zone bounds.
import { describe, expect, it } from "vitest";
import { toLocal, type LngLat, type Vec2 } from "../domain/index.ts";
import {
  lookAhead,
  stepWalk,
  WALK,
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

describe("stepWalk", () => {
  const pose: WalkPose = { at: ORIGIN, heading: 0 };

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

    const east: WalkPose = { at: ORIGIN, heading: 90 };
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
    let walker: WalkPose = { at: [e - 0.00001, (s + n) / 2], heading: 90 };
    for (let i = 0; i < 100; i += 1) walker = stepWalk(walker, held("forward"), 0.05);
    expect(walker.at[0]).toBeLessThanOrEqual(e);
    expect(walker.at[0]).toBeGreaterThanOrEqual(w);
    walker = { at: [(w + e) / 2, s], heading: 180 };
    walker = stepWalk(walker, held("forward"), 0.05);
    expect(walker.at[1]).toBeGreaterThanOrEqual(s);
  });
});

describe("lookAhead", () => {
  it("is the point the given distance along the heading", () => {
    const [dx, dy] = offset(ORIGIN, lookAhead({ at: ORIGIN, heading: 90 }, 30));
    expect(dx).toBeCloseTo(30, 2);
    expect(dy).toBeCloseTo(0, 3);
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
  ])("%s → %s", (code, control) => {
    expect(walkControlFor(code)).toBe(control);
  });

  it("ignores other keys", () => {
    expect(walkControlFor("KeyQ")).toBeNull();
    expect(walkControlFor("Space")).toBeNull();
  });
});
