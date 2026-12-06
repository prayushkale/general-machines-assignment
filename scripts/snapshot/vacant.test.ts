// PK-64 (tests first): the pure parts of the "possibly vacant" lots snapshot (spec 002 §S10 AC1,
// MAP_VIEWS_RESEARCH.md §5a): which OSM tags count, the พ.5 clip, and the manifest merge.
import { describe, expect, it } from "vitest";
import { inPolygons, mergeManifest, vacantKind, vacantLots, vacantQuery } from "./vacant.ts";

type Pos = [number, number];
const square = (x: number, y: number, d: number): Pos[] => [
  [x, y],
  [x + d, y],
  [x + d, y + d],
  [x, y + d],
  [x, y],
];
const way = (id: number, tags: Record<string, string>, ring: Pos[]) => ({
  type: "way" as const,
  id,
  tags,
  geometry: ring.map(([lon, lat]) => ({ lon, lat })),
});
/** One zone polygon (outer ring with a hole), as the BMA map has them. */
const ZONE: Pos[][][] = [[square(0, 0, 10), square(4, 4, 2)]];

describe("vacantKind (MAP_VIEWS_RESEARCH §5a)", () => {
  it("counts brownfield, greenfield and construction land, and buildings under construction", () => {
    expect(vacantKind({ landuse: "brownfield" })).toBe("brownfield");
    expect(vacantKind({ landuse: "greenfield" })).toBe("greenfield");
    expect(vacantKind({ landuse: "construction" })).toBe("construction");
    expect(vacantKind({ building: "construction" })).toBe("building-construction");
  });

  it("ignores everything else (there is no OSM 'vacant' tag)", () => {
    expect(vacantKind({ landuse: "residential" })).toBeNull();
    expect(vacantKind({ building: "yes" })).toBeNull();
    expect(vacantKind({})).toBeNull();
    expect(vacantKind(undefined)).toBeNull();
  });

  it("prefers the land use when a way has both", () => {
    expect(vacantKind({ landuse: "brownfield", building: "construction" })).toBe("brownfield");
  });
});

describe("vacantQuery", () => {
  it("asks Overpass for the four tag kinds in the box, with full geometry", () => {
    const q = vacantQuery([100.5, 13.7, 100.6, 13.8], 180);
    expect(q).toContain("[timeout:180]");
    expect(q).toContain(
      'way["landuse"~"^(brownfield|greenfield|construction)$"](13.7,100.5,13.8,100.6)',
    );
    expect(q).toContain('way["building"="construction"](13.7,100.5,13.8,100.6)');
    expect(q).toContain("out geom;");
  });
});

describe("inPolygons", () => {
  it("is inside an outer ring and outside its holes", () => {
    expect(inPolygons([1, 1], ZONE)).toBe(true);
    expect(inPolygons([5, 5], ZONE)).toBe(false);
    expect(inPolygons([11, 1], ZONE)).toBe(false);
  });
});

describe("vacantLots (spec 002 §S10 AC1: clipped to พ.5)", () => {
  it("keeps closed vacant ways whose centre lies in the zone, with no personal data", () => {
    const fc = vacantLots(
      [
        way(30, { landuse: "construction", name: "Site A", operator: "Someone" }, square(1, 1, 1)),
        way(20, { building: "construction" }, square(7, 7, 1)),
      ],
      ZONE,
    );
    expect(fc.type).toBe("FeatureCollection");
    // Ordered by OSM id, so a re-run writes the same file.
    expect(fc.features.map((f) => f.properties)).toEqual([
      { id: 1, osm: "way/20", kind: "building-construction" },
      { id: 2, osm: "way/30", kind: "construction", name: "Site A" },
    ]);
    expect(fc.features[1]?.geometry).toEqual({ type: "Polygon", coordinates: [square(1, 1, 1)] });
  });

  it("drops lots outside the zone or in a hole, other tags, and open or tiny ways", () => {
    const fc = vacantLots(
      [
        way(1, { landuse: "brownfield" }, square(20, 20, 1)),
        way(2, { landuse: "brownfield" }, square(4.5, 4.5, 0.5)),
        way(3, { landuse: "residential" }, square(1, 1, 1)),
        way(4, { landuse: "brownfield" }, square(1, 1, 1).slice(0, 4)),
        way(5, { landuse: "brownfield" }, [
          [1, 1],
          [2, 1],
          [1, 1],
        ]),
      ],
      ZONE,
    );
    expect(fc.features).toEqual([]);
  });

  it("rounds coordinates to 7 decimals", () => {
    const fc = vacantLots(
      [way(9, { landuse: "greenfield" }, square(1.123456789, 1.123456789, 1))],
      ZONE,
    );
    expect(fc.features[0]?.geometry.coordinates[0]?.[0]).toEqual([1.1234568, 1.1234568]);
  });
});

describe("mergeManifest", () => {
  const entry = (path: string, featureCount: number) => ({
    path,
    bytes: 1,
    sha256: "0".repeat(64),
    source: "osm",
    layer: "x",
    fetchedAt: "2026-12-07T00:00:00Z",
    licence: "x",
    featureCount,
  });

  it("replaces entries for files written now and keeps the others in place", () => {
    const merged = mergeManifest(
      [entry("zones-2556.geojson", 1), entry("vacant-lots.geojson", 2)],
      [entry("vacant-lots.geojson", 5), entry("new.geojson", 3)],
    );
    expect(merged.map((e) => [e.path, e.featureCount])).toEqual([
      ["zones-2556.geojson", 1],
      ["vacant-lots.geojson", 5],
      ["new.geojson", 3],
    ]);
  });
});
