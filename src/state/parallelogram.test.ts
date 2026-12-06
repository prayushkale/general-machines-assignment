// PK-59 (spec S5 AC2, AC3): three corners A, B, C make a parallelogram with D = A + C − B,
// computed in metres about the corners (local projection), not in raw lng/lat.
import { describe, expect, it } from "vitest";
import { plotArea, toLngLat, toLocal, type LngLat, type Vec2 } from "../domain/index.ts";
import { closedCorners, parallelogramCorner } from "./parallelogram.ts";
import { drawingIssues } from "./store.ts";

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);

/** Metres between two points. */
function gap(a: LngLat, b: LngLat): number {
  const [p, q] = toLocal([a, b]).local as [Vec2, Vec2];
  return Math.hypot(q[0] - p[0], q[1] - p[1]);
}

describe("parallelogramCorner", () => {
  it("completes a square: D = A + C − B", () => {
    const d = parallelogramCorner([at(-20, -20), at(20, -20), at(20, 20)]);
    expect(d).not.toBeNull();
    expect(gap(d as LngLat, at(-20, 20))).toBeLessThan(1e-6);
  });

  it("completes a skewed parallelogram in metres", () => {
    const d = parallelogramCorner([at(0, 0), at(30, 0), at(40, 20)]);
    expect(gap(d as LngLat, at(10, 20))).toBeLessThan(1e-6);
  });

  it("works in metres, not degrees: far from the equator the result still closes the shape", () => {
    // At 60° N a degree of longitude is half a degree of latitude in metres; a naive lng/lat sum
    // happens to agree for D = A + C − B, so check the side lengths are a true parallelogram's
    // (to 1 cm: each pair is measured about its own centre).
    const north: LngLat = [10, 60];
    const p = (x: number, y: number): LngLat => toLngLat(north, [x, y] as Vec2);
    const [a, b, c] = [p(0, 0), p(50, 5), p(70, 45)];
    const d = parallelogramCorner([a, b, c]) as LngLat;
    expect(gap(a, b)).toBeCloseTo(gap(d, c), 2);
    expect(gap(b, c)).toBeCloseTo(gap(a, d), 2);
  });

  it("only for exactly three corners", () => {
    expect(parallelogramCorner([])).toBeNull();
    expect(parallelogramCorner([at(0, 0), at(10, 0)])).toBeNull();
    expect(parallelogramCorner([at(0, 0), at(10, 0), at(10, 10), at(0, 10)])).toBeNull();
  });
});

describe("closedCorners", () => {
  it("adds D to three corners, leaves any other count alone", () => {
    const three = [at(-20, -20), at(20, -20), at(20, 20)];
    const closed = closedCorners(three);
    expect(closed).toHaveLength(4);
    expect(closed.slice(0, 3)).toEqual(three);
    expect(plotArea(closed).m2).toBeCloseTo(1600, 3);
    const four = [...three, at(-20, 20)];
    expect(closedCorners(four)).toBe(four);
  });
});

describe("drawingIssues with three corners (AC3)", () => {
  it("near-collinear corners are a validation issue, not a crash", () => {
    const corners = [at(0, 0), at(50, 0), at(100, 1e-9)];
    expect(() => drawingIssues(corners)).not.toThrow();
    expect(drawingIssues(corners).map((i) => i.code)).toEqual(["PLOT_ZERO_AREA"]);
  });

  it("a good triangle of clicks has no issues: its parallelogram is the plot", () => {
    expect(drawingIssues([at(0, 0), at(30, 0), at(40, 20)])).toEqual([]);
  });
});
