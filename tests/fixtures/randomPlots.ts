// fast-check generators for random simple plots in local metres (SC-004 property tests).
import fc from "fast-check";
import type { Vec2 } from "../../src/domain/types.ts";

/**
 * Star-shaped plot: corners at increasing angles around the origin, each at its own radius.
 * Sorted angles keep it simple: with gaps in [0.5, 1] no angular gap reaches π once there are
 * 4+ corners, and any 3 corners are simple. Winding may be CW for triangles; callers normalise.
 */
export const starPlot: fc.Arbitrary<Vec2[]> = fc
  .array(
    fc.record({
      gap: fc.double({ min: 0.5, max: 1, noNaN: true }),
      r: fc.double({ min: 15, max: 60, noNaN: true }),
    }),
    {
      minLength: 3,
      maxLength: 9,
    },
  )
  .map((parts) => {
    const total = parts.reduce((sum, p) => sum + p.gap, 0);
    let angle = 0;
    return parts.map(({ gap, r }) => {
      angle += (gap / total) * 2 * Math.PI;
      return [r * Math.cos(angle), r * Math.sin(angle)] as const;
    });
  });
