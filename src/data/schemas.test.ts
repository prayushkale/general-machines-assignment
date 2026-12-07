// T056: Valibot schemas for each site-data file (contracts/site-data.md, data-model.md §4).
import { readdirSync, readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import {
  BUILDING_TILE_RE,
  BuildingsSchema,
  ManifestSchema,
  RoadsSchema,
  StationsSchema,
  VacantLotsSchema,
  ZonesSchema,
  toArabicDigits,
} from "./schemas.ts";

const square = [
  [
    [100.54, 13.745],
    [100.5401, 13.745],
    [100.5401, 13.7451],
    [100.54, 13.745],
  ],
];
const BBOX = [100.5, 13.7, 100.6, 13.8];

const buildings = (props: Record<string, unknown>) => ({
  type: "FeatureCollection",
  bbox: BBOX,
  features: [
    { type: "Feature", properties: props, geometry: { type: "Polygon", coordinates: square } },
  ],
});

const roads = (props: Record<string, unknown>) => ({
  type: "FeatureCollection",
  bbox: BBOX,
  features: [
    {
      type: "Feature",
      properties: props,
      geometry: {
        type: "LineString",
        coordinates: [
          [100.54, 13.745],
          [100.541, 13.746],
        ],
      },
    },
  ],
});

const ok = (schema: v.GenericSchema, input: unknown) => v.safeParse(schema, input).success;

describe("BuildingsSchema", () => {
  it("accepts id, h and hs only", () => {
    expect(ok(BuildingsSchema, buildings({ id: 1, h: 10.5, hs: "bma" }))).toBe(true);
    expect(ok(BuildingsSchema, buildings({ id: 2, h: 10.5, hs: "osm" }))).toBe(true);
    expect(ok(BuildingsSchema, buildings({ id: 3, h: 10.5, hs: "estimate" }))).toBe(true);
  });

  it("rejects any other property (privacy: owner, address or BMA fields never pass)", () => {
    expect(ok(BuildingsSchema, buildings({ id: 1, h: 10.5, hs: "bma", OWNER: "x" }))).toBe(false);
    expect(ok(BuildingsSchema, buildings({ id: 1, h: 10.5, hs: "bma", BL_TYPE: "1" }))).toBe(false);
  });

  it("rejects a bad height source, a non-positive height or a non-integer id", () => {
    expect(ok(BuildingsSchema, buildings({ id: 1, h: 10.5, hs: "guess" }))).toBe(false);
    expect(ok(BuildingsSchema, buildings({ id: 1, h: 0, hs: "bma" }))).toBe(false);
    expect(ok(BuildingsSchema, buildings({ id: 1.5, h: 10, hs: "bma" }))).toBe(false);
  });

  it("rejects an infinite or implausible height (JSON 1e999 parses to Infinity)", () => {
    const parsed = (h: string): unknown =>
      JSON.parse(
        JSON.stringify(buildings({ id: 1, h: 0, hs: "bma" })).replace('"h":0', `"h":${h}`),
      );
    expect(ok(BuildingsSchema, parsed("1e999"))).toBe(false);
    expect(ok(BuildingsSchema, parsed("1001"))).toBe(false);
    expect(ok(BuildingsSchema, parsed("1000"))).toBe(true);
  });

  it("rejects coordinates outside longitude ±180 / latitude ±90", () => {
    const fc = buildings({ id: 1, h: 10, hs: "bma" });
    const bad = JSON.parse(JSON.stringify(fc).replace("100.54,13.745", "200.54,13.745")) as unknown;
    expect(JSON.stringify(bad)).toContain("200.54");
    expect(ok(BuildingsSchema, bad)).toBe(false);
    const badLat = JSON.parse(
      JSON.stringify(fc).replace("100.54,13.745", "100.54,93.745"),
    ) as unknown;
    expect(ok(BuildingsSchema, badLat)).toBe(false);
  });

  it("needs a bbox (the data's extent) and polygon geometry", () => {
    const noBbox: Record<string, unknown> = { ...buildings({ id: 1, h: 10, hs: "bma" }) };
    delete noBbox["bbox"];
    expect(ok(BuildingsSchema, noBbox)).toBe(false);
    expect(ok(BuildingsSchema, roads({ id: 1, h: 10, hs: "bma" }))).toBe(false);
  });

  it("accepts MultiPolygon footprints", () => {
    const fc = buildings({ id: 1, h: 10, hs: "bma" });
    const feature = fc.features[0];
    if (!feature) throw new Error("fixture");
    const multi = {
      ...fc,
      features: [{ ...feature, geometry: { type: "MultiPolygon", coordinates: [square] } }],
    };
    expect(ok(BuildingsSchema, multi)).toBe(true);
  });
});

describe("RoadsSchema", () => {
  it("accepts id with optional name, nameTh, lanes and ls", () => {
    expect(ok(RoadsSchema, roads({ id: 1 }))).toBe(true);
    expect(
      ok(
        RoadsSchema,
        roads({ id: 1, name: "Ratchadamri Road", nameTh: "ถนนราชดำริ", lanes: 6, ls: "osm" }),
      ),
    ).toBe(true);
  });

  it("rejects other properties and a bad lane source", () => {
    expect(ok(RoadsSchema, roads({ id: 1, width: 30 }))).toBe(false);
    expect(ok(RoadsSchema, roads({ id: 1, lanes: 2, ls: "guess" }))).toBe(false);
  });
});

describe("ZonesSchema", () => {
  const zone = (props: Record<string, unknown>) => ({
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: props, geometry: { type: "Polygon", coordinates: square } },
    ],
  });

  it("normalises Thai digits in zone codes to Arabic digits", () => {
    const r = v.safeParse(ZonesSchema, zone({ code: "พ.๕", subZone: "พ.๕-๒", far: 10, osr: 3 }));
    expect(r.success).toBe(true);
    if (!r.success) return;
    expect(r.output.features[0]?.properties).toEqual({
      code: "พ.5",
      subZone: "พ.5-2",
      far: 10,
      osr: 3,
    });
  });

  it("rejects other properties", () => {
    expect(ok(ZonesSchema, zone({ code: "พ.5", subZone: "", far: 10, osr: 3, LAW_URL: "x" }))).toBe(
      false,
    );
  });
});

describe("StationsSchema", () => {
  it("accepts name and type only", () => {
    const fc = (props: Record<string, unknown>) => ({
      type: "FeatureCollection",
      features: [
        { type: "Feature", properties: props, geometry: { type: "Polygon", coordinates: square } },
      ],
    });
    expect(ok(StationsSchema, fc({ name: "Chit Lom", type: "BTS" }))).toBe(true);
    expect(ok(StationsSchema, fc({ name: "Chit Lom", type: "BTS", DISTANCE: 500 }))).toBe(false);
  });
});

describe("ManifestSchema", () => {
  const entry = {
    path: "site-buildings.geojson",
    bytes: 10,
    sha256: "a".repeat(64),
    source: "bma+osm",
    layer: "Landuse_Building/0",
    fetchedAt: "2026-12-06T09:00:00Z",
    licence: "BMA; © OpenStreetMap contributors (ODbL)",
    featureCount: 1,
  };

  it("accepts a list of file entries, with an optional ordered bbox for tiled building files", () => {
    expect(ok(ManifestSchema, { files: [entry] })).toBe(true);
    expect(ok(ManifestSchema, { files: [{ ...entry, bbox: BBOX }] })).toBe(true);
    expect(ok(ManifestSchema, { files: [{ ...entry, bbox: [200, 13.7, 100.6, 13.8] }] })).toBe(
      false,
    );
    expect(ok(ManifestSchema, { files: [{ ...entry, bbox: [100.6, 13.7, 100.5, 13.8] }] })).toBe(
      false,
    );
  });

  it("rejects a bad sha256 or a missing field", () => {
    expect(ok(ManifestSchema, { files: [{ ...entry, sha256: "xyz" }] })).toBe(false);
    const noLicence: Record<string, unknown> = { ...entry };
    delete noLicence["licence"];
    expect(ok(ManifestSchema, { files: [noLicence] })).toBe(false);
  });
});

describe("toArabicDigits", () => {
  it("maps ๐–๙ to 0–9 and leaves other text alone", () => {
    expect(toArabicDigits("ย.๑๐ ก-๕")).toBe("ย.10 ก-5");
    expect(toArabicDigits("พ.5")).toBe("พ.5");
  });
});

describe("committed snapshot files pass their schemas", () => {
  const dir = new URL("../../public/data/", import.meta.url);
  const read = (name: string): unknown => JSON.parse(readFileSync(new URL(name, dir), "utf8"));
  const tiles = readdirSync(dir)
    .filter((f) => BUILDING_TILE_RE.test(f))
    .sort()
    .map((f) => [f, BuildingsSchema] as const);

  it("finds committed building tiles (PK-50)", () => {
    expect(tiles.length).toBeGreaterThan(0);
  });

  it.each([
    ["manifest.json", ManifestSchema],
    ["site-buildings.geojson", BuildingsSchema],
    ["site-roads.geojson", RoadsSchema],
    ["zones-2556.geojson", ZonesSchema],
    ["stations-500m.geojson", StationsSchema],
    ["vacant-lots.geojson", VacantLotsSchema],
    ...tiles,
  ] as const)("%s", (name, schema) => {
    const r = v.safeParse(schema, read(name));
    expect(r.issues?.[0]?.message).toBeUndefined();
    expect(r.success).toBe(true);
  });
});
