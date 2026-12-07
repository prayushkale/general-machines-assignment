// PK-106 (spec 004 §S7 AC4, tests first): `pnpm lots:apply <exported.geojson>` checks the
// reviewed lots against the schema, then gives the new vacant-lots.geojson and the manifest with
// that file's featureCount, bytes, sha256 and reviewedAt brought up to date.
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as v from "valibot";
import { ManifestSchema, VacantLotsSchema, type Manifest } from "../../src/data/schemas.ts";
import { applyVacantReview, runApply } from "./applyVacantReview.ts";

const SHA = "0".repeat(64);
const manifest: Manifest = {
  files: [
    {
      path: "zones-2556.geojson",
      bytes: 10,
      sha256: SHA,
      source: "bma",
      layer: "zones",
      fetchedAt: "2026-12-07T06:53:25Z",
      licence: "BMA",
      featureCount: 1,
    },
    {
      path: "vacant-lots.geojson",
      bytes: 24456,
      sha256: SHA,
      source: "osm",
      layer: "OSM Overpass",
      fetchedAt: "2026-12-07T06:53:25Z",
      licence: "© OpenStreetMap contributors, ODbL 1.0",
      featureCount: 66,
    },
  ],
};

const lot = (id: number) => ({
  type: "Feature",
  properties: { id, osm: `way/${String(id)}`, kind: "brownfield" },
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [100.54, 13.74],
        [100.541, 13.74],
        [100.541, 13.741],
        [100.54, 13.74],
      ],
    ],
  },
});

const exported = JSON.stringify({
  type: "FeatureCollection",
  features: [lot(3), lot(7)],
  verifiedAt: "2026-12-08T09:30:00.000Z",
});

describe("applyVacantReview", () => {
  it("writes the lots compactly and updates featureCount, bytes, sha256 and reviewedAt", () => {
    const { geojson, manifest: next } = applyVacantReview(exported, manifest);
    const parsed = v.parse(VacantLotsSchema, JSON.parse(geojson));
    expect(parsed.features.map((f) => f.properties.id)).toEqual([3, 7]);
    expect(parsed.verifiedAt).toBe("2026-12-08T09:30:00.000Z");
    const entry = next.files.find((f) => f.path === "vacant-lots.geojson");
    expect(entry).toMatchObject({
      featureCount: 2,
      bytes: Buffer.byteLength(geojson),
      sha256: createHash("sha256").update(geojson).digest("hex"),
      reviewedAt: "2026-12-08T09:30:00.000Z",
      // Where the lots came from is unchanged.
      fetchedAt: "2026-12-07T06:53:25Z",
      source: "osm",
    });
    // Other files are left alone, and the result is still a valid manifest.
    expect(next.files[0]).toEqual(manifest.files[0]);
    expect(v.safeParse(ManifestSchema, next).success).toBe(true);
  });

  it("refuses a file that is not a valid lots collection", () => {
    expect(() => applyVacantReview("{nope", manifest)).toThrow(/JSON/);
    const bad = JSON.stringify({
      type: "FeatureCollection",
      features: [{ ...lot(1), properties: { id: 1, osm: "way/1", kind: "x" } }],
      verifiedAt: "2026-12-08T09:30:00.000Z",
    });
    expect(() => applyVacantReview(bad, manifest)).toThrow(/schema/);
  });

  it("refuses an export with no review date", () => {
    const undated = JSON.stringify({ type: "FeatureCollection", features: [lot(1)] });
    expect(() => applyVacantReview(undated, manifest)).toThrow(/verifiedAt/);
  });

  it("refuses an export with no lots, which would empty the app", () => {
    const none = JSON.stringify({
      type: "FeatureCollection",
      features: [],
      verifiedAt: "2026-12-08T09:30:00.000Z",
    });
    expect(() => applyVacantReview(none, manifest)).toThrow(/no Free lots/);
  });

  it("refuses a manifest without a vacant-lots entry", () => {
    const other = { files: manifest.files.slice(0, 1) };
    expect(() => applyVacantReview(exported, other)).toThrow(/vacant-lots/);
  });
});

describe("runApply (the CLI)", () => {
  it("names manifest.json when it is broken", () => {
    const dir = mkdtempSync(join(tmpdir(), "lots-apply-"));
    writeFileSync(join(dir, "export.geojson"), exported);
    writeFileSync(join(dir, "manifest.json"), "{}");
    expect(() => runApply(join(dir, "export.geojson"), dir)).toThrow(/manifest\.json/);
  });

  it("writes vacant-lots.geojson and manifest.json into the data folder", () => {
    const dir = mkdtempSync(join(tmpdir(), "lots-apply-"));
    const input = join(dir, "export.geojson");
    writeFileSync(input, exported);
    writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
    const summary = runApply(input, dir);
    expect(summary).toMatch(/2 lots/);
    const written = readFileSync(join(dir, "vacant-lots.geojson"), "utf8");
    const next = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as Manifest;
    const entry = next.files.find((f) => f.path === "vacant-lots.geojson");
    expect(entry?.sha256).toBe(createHash("sha256").update(written).digest("hex"));
    expect(readFileSync(join(dir, "manifest.json"), "utf8").endsWith("}\n")).toBe(true);
  });
});
