// The allowed space (US1-5; FR-014, FR-020, FR-021; TECH_RESEARCH §5). Class first, then shape:
// "high" = MR 33 ข้อ 4, 6 m on every edge; "low" = BMA ข้อ 50 on the road edge, ข้อ 54 3 m on the
// rest, and under 23 m (MR 33 ข้อ 1). The top is the BMA ข้อ 49 plane, cut flat at the cap.
import {
  HIGH_RISE_M,
  lowRiseRoadSetbackM,
  SETBACK_HIGH_M,
  SETBACK_SIDE_LOW_M,
} from "../rules/limits.ts";
import type { Vec2 } from "../types.ts";
import { intersect, subtract, totalArea } from "./clip.ts";
import { buildEnvelopeMesh, type EnvelopeMesh } from "./envelopeMesh.ts";
import { signedArea } from "./polygon.ts";
import { insetPerEdge } from "./setback.ts";
import { halfPlaneAbove, heightAt, skyPlane, type Plane } from "./skyPlane.ts";

export type EnvelopeClass = "high" | "low";

/** A piece of the footprint with one roof: the sloped plane or the flat cap. */
export interface EnvelopePart {
  ring: Vec2[];
  roof: "plane" | "cap";
}

export interface Envelope {
  class: EnvelopeClass;
  /** Setback per edge of the CCW plot, metres. */
  setbacksM: number[];
  /** Buildable footprint: may be several parts, or empty. */
  insetPolygon: Vec2[][];
  insetAreaM2: number;
  parts: EnvelopePart[];
  plane: Plane;
  /** Low class only: the building must stay under this height. */
  flatCapM?: number;
  /** Height allowed at the street-side setback line. */
  streetLineHeightM: number;
  /** Highest point of the envelope (0 when there is no buildable area). */
  backLineHeightM: number;
  mesh: EnvelopeMesh;
}

export interface EnvelopeInput {
  ccw: readonly Vec2[];
  frontageEdge: number;
  roadWidthM: number;
  class: EnvelopeClass;
}

function edgeSetbacks({ ccw, frontageEdge, roadWidthM, class: cls }: EnvelopeInput): number[] {
  if (cls === "high") return ccw.map(() => SETBACK_HIGH_M);
  return ccw.map((_, i) =>
    i === frontageEdge ? lowRiseRoadSetbackM(roadWidthM) : SETBACK_SIDE_LOW_M,
  );
}

export function computeEnvelope(input: EnvelopeInput): Envelope {
  const { ccw, frontageEdge, roadWidthM } = input;
  // Programmer error, not user input: evaluate() always passes CCW corners (ensureCcw).
  if (signedArea(ccw) < 0) throw new Error("computeEnvelope: corners must be counter-clockwise");
  const setbacksM = edgeSetbacks(input);
  const plane = skyPlane(ccw, frontageEdge, roadWidthM);
  // Where the plane is at or below ground nothing can be built (§7.1-A).
  const insetPolygon = intersect(insetPerEdge(ccw, setbacksM), [halfPlaneAbove(plane, 0)]);
  const flatCapM = input.class === "low" ? HIGH_RISE_M : undefined;

  let parts: EnvelopePart[];
  if (flatCapM === undefined) {
    parts = insetPolygon.map((ring) => ({ ring, roof: "plane" }));
  } else {
    const above = [halfPlaneAbove(plane, flatCapM)];
    parts = [
      ...subtract(insetPolygon, above).map((ring): EnvelopePart => ({ ring, roof: "plane" })),
      ...intersect(insetPolygon, above).map((ring): EnvelopePart => ({ ring, roof: "cap" })),
    ];
  }

  const roofHeights = parts.flatMap((p) =>
    p.roof === "cap" ? [flatCapM as number] : p.ring.map((v) => heightAt(plane, v)),
  );
  const streetLine = 2 * ((setbacksM[frontageEdge] as number) + roadWidthM);

  return {
    class: input.class,
    setbacksM,
    insetPolygon,
    insetAreaM2: totalArea(insetPolygon),
    parts,
    plane,
    ...(flatCapM === undefined ? {} : { flatCapM }),
    streetLineHeightM: Math.min(streetLine, flatCapM ?? Infinity),
    backLineHeightM: roofHeights.length > 0 ? Math.max(...roofHeights) : 0,
    mesh: buildEnvelopeMesh(parts, plane, flatCapM),
  };
}
