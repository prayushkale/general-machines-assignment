/** MapLibre's default `maxCanvasSize` (both sides, device px). Raising it costs GPU memory and
 * frame time for no visible gain, so we size the ratio to fit it instead (PK-52). */
export const MAX_CANVAS_PX = 4096;

/**
 * The pixel ratio for the map canvas: the screen's own (sharp on 2x screens), never above 2 (DPR ≤ 2,
 * T033), and small enough that the canvas stays within MAX_CANVAS_PX on both sides. MapLibre would
 * shrink an over-large canvas by itself, but warns when it does; this gives the same picture
 * without the warning. A 0×0 (hidden) stage keeps the screen ratio.
 */
export function stagePixelRatio(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
): number {
  return Math.min(
    devicePixelRatio || 1,
    2,
    cssWidth > 0 ? MAX_CANVAS_PX / cssWidth : Infinity,
    cssHeight > 0 ? MAX_CANVAS_PX / cssHeight : Infinity,
  );
}
