// PK-50 (Story 13, tests first): splitting site-buildings.geojson into a small preset slice plus
// lazy-loaded spatial tiles whenever the initial snapshot exceeds the 2.5 MB gzipped budget.
import { describe, expect, it } from "vitest";
import type { BuildingCollection } from "../../src/data/schemas.ts";
import {
  BUILDING_TILE_RE,
  SITE_BUDGET_GZ_BYTES,
  bboxesIntersect,
  featureBBox,
  pruneTileEntries,
  splitBuildings,
} from "./split.ts";
import type { BBox } from "./transform.ts";

type Feature = BuildingCollection["features"][number];

function boxFeature(
  id: number,
  w: number,
  s: number,
  e: number,
  n: number,
  hs: "bma" | "osm" | "estimate" = "bma",
): Feature {
  return {
    type: "Feature",
    properties: { id, h: hs === "estimate" ? 10.5 : 21, hs },
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [w, s],
          [e, s],
          [e, n],
          [w, n],
          [w, s],
        ],
      ],
    },
  };
}

describe("splitBuildings (PK-50 AC2)", () => {
  const fullBox: BBox = [100.5, 13.7, 100.54, 13.74];
  const presetBox: BBox = [100.515, 13.715, 100.525, 13.725];
  const features: Feature[] = [
    // SW cell (0,0)
    boxFeature(1, 100.502, 13.702, 100.504, 13.704, "bma"),
    // Inside preset box AND straddling the vertical split at 100.52 (centre at 100.519 -> col 0)
    boxFeature(2, 100.517, 13.718, 100.521, 13.722, "osm"),
    // Inside preset box, NE of centre (col 1, row 1)
    boxFeature(3, 100.521, 13.721, 100.523, 13.723, "estimate"),
    // Straddles the boundary of presetBox on the east edge
    boxFeature(4, 100.524, 13.72, 100.528, 13.722, "bma"),
    // Far NE corner (1,1)
    boxFeature(5, 100.535, 13.735, 100.538, 13.738, "bma"),
  ];
  const collection: BuildingCollection = {
    type: "FeatureCollection",
    bbox: [...fullBox],
    features,
  };

  it("uses the 2.5 MB gzipped kill line (contracts/site-data.md)", () => {
    expect(SITE_BUDGET_GZ_BYTES).toBe(2_500_000);
  });

  it("puts every building intersecting the preset box into the preset slice with original ids", () => {
    const { preset } = splitBuildings(collection, presetBox, { cols: 2, rows: 2 });
    expect(preset.bbox).toEqual([...presetBox]);
    expect(preset.features.map((f) => f.properties.id)).toEqual([2, 3, 4]);
  });

  it("partitions every building into exactly one grid tile with zero duplicates", () => {
    const { tiles } = splitBuildings(collection, presetBox, { cols: 2, rows: 2 });
    expect(tiles).toHaveLength(4);
    expect(tiles.every((t) => BUILDING_TILE_RE.test(t.path))).toBe(true);
    const ids = tiles
      .flatMap((t) => t.data.features.map((f) => f.properties.id))
      .sort((a, b) => a - b);
    expect(ids).toEqual([1, 2, 3, 4, 5]);
  });

  it("expands a tile's bbox to cover any straddling building assigned to it", () => {
    const { tiles } = splitBuildings(collection, presetBox, { cols: 2, rows: 2 });
    // Feature 2 has centre (100.519, 13.72) -> cell (0, 1), whose grid east edge is 100.52,
    // while feature 2 extends east to 100.521. The tile's bbox must reach at least 100.521.
    const tileWith2 = tiles.find((t) => t.data.features.some((f) => f.properties.id === 2));
    if (!tileWith2) throw new Error("expected tile holding feature 2");
    expect(tileWith2.data.bbox[2]).toBeGreaterThanOrEqual(100.521);
    // And querying with a box just east of 100.52 finds that tile.
    expect(bboxesIntersect(tileWith2.data.bbox, [100.5205, 13.719, 100.522, 13.721])).toBe(true);
  });

  it("tile bboxes cover the full original extent with no gaps", () => {
    const { tiles } = splitBuildings(collection, presetBox, { cols: 2, rows: 2 });
    const w = Math.min(...tiles.map((t) => t.data.bbox[0]));
    const s = Math.min(...tiles.map((t) => t.data.bbox[1]));
    const e = Math.max(...tiles.map((t) => t.data.bbox[2]));
    const n = Math.max(...tiles.map((t) => t.data.bbox[3]));
    expect([w, s, e, n]).toEqual([...fullBox]);
  });

  it("handles empty tiles, empty collections, MultiPolygons, boundary features, and single-point bboxes without dropping features", () => {
    const empty = splitBuildings(
      { type: "FeatureCollection", bbox: [...fullBox], features: [] },
      presetBox,
      { cols: 2, rows: 2 },
    );
    expect(empty.preset.features).toEqual([]);
    expect(empty.tiles).toHaveLength(4);
    expect(empty.tiles.every((t) => t.data.features.length === 0)).toBe(true);

    const singlePoint = splitBuildings(
      {
        type: "FeatureCollection",
        bbox: [100.54, 13.745, 100.54, 13.745],
        features: [boxFeature(7, 100.54, 13.745, 100.54, 13.745)],
      },
      [100.53, 13.74, 100.55, 13.75],
      { cols: 2, rows: 2 },
    );
    expect(singlePoint.tiles.flatMap((t) => t.data.features.map((f) => f.properties.id))).toEqual([
      7,
    ]);
    // Preset bbox is clamped to buildings.bbox so it never claims coverage beyond the snapshot.
    expect(singlePoint.preset.bbox).toEqual([100.54, 13.745, 100.54, 13.745]);

    // Building sitting directly on the outer E/N edge is kept in the top-right tile.
    const onEdge = splitBuildings(
      {
        type: "FeatureCollection",
        bbox: [...fullBox],
        features: [boxFeature(8, 100.539, 13.739, 100.54, 13.74)],
      },
      presetBox,
      { cols: 2, rows: 2 },
    );
    expect(
      onEdge.tiles.find((t) => t.path === "site-buildings-1-1.geojson")?.data.features,
    ).toHaveLength(1);
  });

  it("throws on invalid grid dimensions, inverted bbox, or empty building geometry", () => {
    expect(() => splitBuildings(collection, presetBox, { cols: 0, rows: 2 })).toThrow(/grid/);
    expect(() =>
      splitBuildings(
        { type: "FeatureCollection", bbox: [100.6, 13.7, 100.5, 13.8], features: [] },
        presetBox,
      ),
    ).toThrow(/inverted/);
    expect(() => featureBBox({ type: "Polygon", coordinates: [] })).toThrow(/no coordinates/);
  });
});

describe("featureBBox & bboxesIntersect", () => {
  it("handles Polygon and MultiPolygon footprints", () => {
    const multi: Feature = {
      type: "Feature",
      properties: { id: 9, h: 14, hs: "bma" },
      geometry: {
        type: "MultiPolygon",
        coordinates: [
          [
            [
              [100.5, 13.7],
              [100.51, 13.7],
              [100.51, 13.71],
              [100.5, 13.7],
            ],
          ],
          [
            [
              [100.52, 13.72],
              [100.53, 13.72],
              [100.53, 13.73],
              [100.52, 13.72],
            ],
          ],
        ],
      },
    };
    expect(featureBBox(multi.geometry)).toEqual([100.5, 13.7, 100.53, 13.73]);
  });

  it("detects overlapping, touching, and disjoint boxes", () => {
    expect(bboxesIntersect([0, 0, 2, 2], [1, 1, 3, 3])).toBe(true);
    expect(bboxesIntersect([0, 0, 1, 1], [1, 0, 2, 1])).toBe(true);
    expect(bboxesIntersect([0, 0, 1, 1], [1.1, 0, 2, 1])).toBe(false);
  });
});

describe("pruneTileEntries", () => {
  it("drops stale building-tile entries while keeping non-tile files", () => {
    const existing = [
      { path: "zones-2556.geojson" },
      { path: "site-buildings.geojson" },
      { path: "site-buildings-0-0.geojson" },
      { path: "site-buildings-1-0.geojson" },
      { path: "site-roads.geojson" },
    ];
    expect(pruneTileEntries(existing).map((e) => e.path)).toEqual([
      "zones-2556.geojson",
      "site-buildings.geojson",
      "site-roads.geojson",
    ]);
  });
});
