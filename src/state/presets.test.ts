// The Ratchadamri preset must sit where SB's benchmark plot sits: on the east side of Ratchadamri
// Road, north of Phloen Chit Road, fronting Ratchadamri only (PK-38 Stage 8 defect D1).
// Road geometry: OpenStreetMap carriageway nodes near Ratchaprasong, read 2026-12-06 via Overpass
// (ways 156985392 + 1279234325 northbound east side, 1311813946 + 1308939988 west side,
// 935217072 Phloen Chit north side). © OpenStreetMap contributors, ODbL.
import { describe, expect, it } from "vitest";
import type { LngLat, Vec2 } from "../domain/types.ts";
import { PRESETS } from "./presets.ts";

const RATCHADAMRI_EAST: [LngLat, LngLat] = [
  [100.540286, 13.744623],
  [100.54085, 13.748111],
];
const RATCHADAMRI_WEST: [LngLat, LngLat] = [
  [100.540194, 13.74464],
  [100.540559, 13.747306],
];
const PHLOEN_CHIT_NORTH: [LngLat, LngLat] = [
  [100.540286, 13.744623],
  [100.543864, 13.744028],
];

// Same equirectangular frame the app uses (projection.ts), about one fixed point.
const ORIGIN: LngLat = [100.5405, 13.745];
const K = 6_371_008.8 * (Math.PI / 180);
const local = ([lng, lat]: LngLat): Vec2 => [
  (lng - ORIGIN[0]) * K * Math.cos(ORIGIN[1] * (Math.PI / 180)),
  (lat - ORIGIN[1]) * K,
];

/** Signed distance of p from the line a→b; positive on the right (east of a northbound line). */
function side(p: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  return ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / Math.hypot(dx, dy);
}

const preset = PRESETS.find((p) => p.id === "ratchadamri");
if (!preset) throw new Error("ratchadamri preset missing");
const corners = preset.plot.map(local);
const n = corners.length;
const fa = corners[preset.frontageEdge] as Vec2;
const fb = corners[(preset.frontageEdge + 1) % n] as Vec2;
const [e0, e1] = RATCHADAMRI_EAST.map(local) as [Vec2, Vec2];
const [w0, w1] = RATCHADAMRI_WEST.map(local) as [Vec2, Vec2];
const [p0, p1] = PHLOEN_CHIT_NORTH.map(local) as [Vec2, Vec2];
const angle = (a: Vec2, b: Vec2) => Math.atan2(b[0] - a[0], b[1] - a[1]); // bearing from north

describe("Ratchadamri preset sits on Ratchadamri Road (D1)", () => {
  it("has its frontage edge parallel to Ratchadamri Road (within 1°)", () => {
    // The frontage runs north→south or south→north; compare as an undirected line.
    let diff = Math.abs(angle(fa, fb) - angle(e0, e1)) % Math.PI;
    diff = Math.min(diff, Math.PI - diff);
    expect((diff * 180) / Math.PI).toBeLessThan(1);
  });

  it("puts the frontage on the east road line: half the right-of-way from the road centre", () => {
    // Road centre ≈ halfway between the two carriageway centrelines.
    const centreOffset = -side(w0, e0, e1) / 2; // metres west of the east carriageway
    for (const p of [fa, fb]) {
      const fromCentre = side(p, e0, e1) + centreOffset;
      expect(Math.abs(fromCentre - preset.roadWidthM / 2)).toBeLessThan(1.5);
    }
    expect(side(w1, e0, e1)).toBeLessThan(0); // sanity: the west carriageway is west
  });

  it("lies wholly east of the road line, never on the carriageway", () => {
    const centreOffset = -side(w0, e0, e1) / 2;
    for (const c of corners) {
      expect(side(c, e0, e1) + centreOffset).toBeGreaterThanOrEqual(preset.roadWidthM / 2 - 0.5);
    }
  });

  it("stays clear of Phloen Chit Road (one road only), at least 30 m north of it", () => {
    // Phloen Chit runs west→east, so north of it is the negative (left) side.
    for (const c of corners) expect(-side(c, p0, p1)).toBeGreaterThan(30);
  });
});
