import { describe, expect, it } from "vitest";
import { MAX_CANVAS_PX, stagePixelRatio } from "./pixelRatio";

// PK-52: MapLibre warns when the canvas would exceed maxCanvasSize (default 4096 × 4096), so we
// pick a ratio that keeps the canvas inside it ourselves.
describe("stagePixelRatio", () => {
  it("keeps 2 on a laptop stage at 2x", () => {
    expect(stagePixelRatio(1440, 900, 2)).toBe(2);
  });

  it("drops below 2 when a wide 2x stage would exceed 4096 device px", () => {
    const r = stagePixelRatio(2300, 1290, 2);
    expect(r).toBeCloseTo(4096 / 2300, 6); // ≈ 1.78
    expect(2300 * r).toBeLessThanOrEqual(MAX_CANVAS_PX);
  });

  it("caps a 3x phone at 2", () => {
    expect(stagePixelRatio(375, 400, 3)).toBe(2);
  });

  it("limits by height on a tall stage", () => {
    expect(stagePixelRatio(1000, 2560, 2)).toBeCloseTo(4096 / 2560, 6);
  });

  it("uses the device ratio when it is below 2", () => {
    expect(stagePixelRatio(1280, 800, 1)).toBe(1);
  });

  it("falls back to 1 for a missing device ratio and tolerates a 0×0 (hidden) stage", () => {
    expect(stagePixelRatio(1280, 800, 0)).toBe(1);
    expect(stagePixelRatio(0, 0, 2)).toBe(2);
  });
});
