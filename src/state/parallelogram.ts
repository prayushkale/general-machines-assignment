// PK-59 (spec S5 AC2): three clicked corners A, B, C make a parallelogram. Its fourth corner is
// D = A + C − B, worked out in metres about the three corners (the same local projection every
// law distance uses), then turned back into lng/lat. There is no triangle option.
import { toLngLat, toLocal, type LngLat, type Vec2 } from "../domain/index.ts";

/** The fourth corner of the parallelogram A, B, C, D; null unless there are exactly 3 corners. */
export function parallelogramCorner(corners: readonly LngLat[]): LngLat | null {
  if (corners.length !== 3) return null;
  const { origin, local } = toLocal(corners);
  const [a, b, c] = local as [Vec2, Vec2, Vec2];
  return toLngLat(origin, [a[0] + c[0] - b[0], a[1] + c[1] - b[1]]);
}

/** The plot a drawing makes on Confirm: 3 corners become their parallelogram, any other count
 * is kept as drawn (the same array). */
export function closedCorners(corners: readonly LngLat[]): readonly LngLat[] {
  const d = parallelogramCorner(corners);
  return d ? [...corners, d] : corners;
}
