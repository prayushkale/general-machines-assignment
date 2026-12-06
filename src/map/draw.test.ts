// Story 6 (T067): what the draw layer puts on the map, as plain GeoJSON (no MapLibre needed).
import { describe, expect, it } from "vitest";
import type { LngLat } from "../domain/index.ts";
import { drawFeatures } from "./draw.ts";

const C: LngLat[] = [
  [100.54, 13.74],
  [100.541, 13.74],
  [100.541, 13.741],
  [100.54, 13.741],
];

describe("drawFeatures", () => {
  it("nothing when idle", () => {
    expect(
      drawFeatures({ mode: "idle", corners: C, invalid: false, frontageEdge: 0 }).features,
    ).toEqual([]);
  });

  it("drawing: an open outline through the corners so far", () => {
    const f = drawFeatures({
      mode: "drawing",
      corners: C.slice(0, 3),
      invalid: false,
      frontageEdge: 0,
    });
    expect(f.features).toHaveLength(1);
    expect(f.features[0]).toMatchObject({
      properties: { kind: "outline", invalid: false },
      geometry: { type: "LineString", coordinates: C.slice(0, 3) },
    });
  });

  it("editing: a closed outline plus one pickable feature per edge, the road edge marked", () => {
    const f = drawFeatures({ mode: "editing", corners: C, invalid: true, frontageEdge: 2 });
    expect(f.features[0]).toMatchObject({
      properties: { kind: "outline", invalid: true },
      geometry: { coordinates: [...C, C[0]] },
    });
    expect(f.features.slice(1).map((e) => e.properties)).toEqual([
      { kind: "edge", edge: 0, frontage: false },
      { kind: "edge", edge: 1, frontage: false },
      { kind: "edge", edge: 2, frontage: true },
      { kind: "edge", edge: 3, frontage: false },
    ]);
    expect(f.features[4]?.geometry.coordinates).toEqual([C[3], C[0]]);
  });
});
