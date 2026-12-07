// T055: the committed snapshot (public/data) is exactly what the manifest says, holds no personal
// data, stays within the size budget, and agrees with the gazette at the benchmark plot.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { PRESETS } from "../state/presets.ts";
import { BUILDING_TILE_RE } from "./loaders.ts";

const DATA = new URL("../../public/data/", import.meta.url);
const raw = (name: string) => readFileSync(new URL(name, DATA));
const json = (name: string): unknown => JSON.parse(raw(name).toString("utf8"));

interface Entry {
  path: string;
  bytes: number;
  sha256: string;
  featureCount: number;
  bbox?: [number, number, number, number];
}
interface Feature {
  type: string;
  properties: Record<string, unknown>;
  geometry: { type: string; coordinates: unknown };
}
interface Collection {
  features: Feature[];
  bbox?: [number, number, number, number];
}

const manifest = json("manifest.json") as { files: Entry[] };

/** The only properties a committed feature may carry (contracts/site-data.md, privacy rule). */
const ALLOWED: Record<string, readonly string[]> = {
  "site-buildings.geojson": ["id", "h", "hs"],
  "site-roads.geojson": ["id", "name", "nameTh", "lanes", "ls"],
  "zones-2556.geojson": ["code", "subZone", "far", "osr"],
  "stations-500m.geojson": ["name", "type"],
  // PK-64: OSM "possibly vacant" lots; an OSM way id and its tag kind, never an owner.
  "vacant-lots.geojson": ["id", "osm", "kind", "name"],
};

const allowedFor = (path: string): readonly string[] | undefined =>
  ALLOWED[path] ?? (BUILDING_TILE_RE.test(path) ? ALLOWED["site-buildings.geojson"] : undefined);

const tileEntries = manifest.files.filter((f) => BUILDING_TILE_RE.test(f.path));
const allBuildingFiles = ["site-buildings.geojson", ...tileEntries.map((f) => f.path)];

describe("manifest.json", () => {
  it("lists every data file, and only allowed files or building tiles", () => {
    const onDisk = readdirSync(DATA)
      .filter((f) => f !== "manifest.json")
      .sort();
    expect(manifest.files.map((f) => f.path).sort()).toEqual(onDisk);
    const nonTiles = onDisk.filter((f) => !BUILDING_TILE_RE.test(f));
    expect(nonTiles).toEqual(Object.keys(ALLOWED).sort());
  });

  it.each(manifest.files.map((f) => [f.path, f] as const))(
    "%s matches its sha256, byte size, feature count and tile bbox",
    (path, entry) => {
      const bytes = raw(path);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(entry.sha256);
      expect(bytes.length).toBe(entry.bytes);
      const fc = json(path) as Collection;
      expect(fc.features.length).toBe(entry.featureCount);
      if (BUILDING_TILE_RE.test(path)) {
        expect(entry.bbox).toBeDefined();
        expect(entry.bbox).toEqual(fc.bbox);
      }
    },
  );
});

describe("privacy", () => {
  it.each(manifest.files.map((f) => [f.path, allowedFor(f.path)] as const))(
    "%s features carry only allowed properties",
    (path, keys) => {
      expect(keys).toBeDefined();
      const fc = json(path) as Collection;
      const extra = new Set<string>();
      for (const f of fc.features) {
        for (const k of Object.keys(f))
          if (!["type", "properties", "geometry"].includes(k)) extra.add(k);
        for (const k of Object.keys(f.properties)) if (!keys?.includes(k)) extra.add(k);
      }
      expect([...extra]).toEqual([]);
    },
  );

  it("no raw BMA field (UPPER_CASE key, BL_*, OBJECTID) appears anywhere in any file", () => {
    // Every BMA column is an UPPER_CASE name; ours are camelCase. Road names are free text
    // ("Soi No.4 Houses"), so this looks for keys, not words.
    for (const { path } of manifest.files) {
      const text = raw(path).toString("utf8");
      expect(text).not.toMatch(/"[A-Z][A-Z0-9_]*"\s*:/);
      expect(text).not.toMatch(/BL_[A-Z]|OBJECTID/);
    }
  });
});

describe("size budget (Stage 2 kill line #1)", () => {
  it("the initial site data (buildings + roads) is at most 2.5 MB gzipped", () => {
    const gz =
      gzipSync(raw("site-buildings.geojson")).length + gzipSync(raw("site-roads.geojson")).length;
    expect(gz).toBeLessThanOrEqual(2_500_000);
  });

  it("every committed static file stays under Cloudflare Workers' 25 MiB asset limit", () => {
    for (const { path } of manifest.files) {
      expect(raw(path).length).toBeLessThan(25 * 1024 * 1024);
    }
  });
});

describe("height estimates (research R6, FR-041)", () => {
  it("every committed building estimate is 3 storeys × 3.5 m, and every height is plausible", () => {
    for (const path of allBuildingFiles) {
      const buildings = json(path) as Collection;
      for (const { properties: p } of buildings.features) {
        if (p["hs"] === "estimate") expect(p["h"]).toBe(10.5);
        expect(p["h"]).toBeGreaterThan(0);
        expect(p["h"]).toBeLessThanOrEqual(1000);
      }
    }
  });
});

/** Ray-cast point in ring (enough for a fixture check; zone detection proper is Story 6). */
function inRing(p: readonly [number, number], ring: readonly (readonly number[])[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi = 0, yi = 0] = ring[i] ?? [];
    const [xj = 0, yj = 0] = ring[j] ?? [];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function polygonsOf(g: Feature["geometry"]): number[][][][] {
  return g.type === "Polygon" ? [g.coordinates as number[][][]] : (g.coordinates as number[][][][]);
}

function contains(g: Feature["geometry"], p: readonly [number, number]): boolean {
  return polygonsOf(g).some(
    ([outer, ...holes]) => !!outer && inRing(p, outer) && !holes.some((h) => inRing(p, h)),
  );
}

describe("snapshot content", () => {
  const benchmark = PRESETS.find((p) => p.id === "ratchadamri");
  if (!benchmark) throw new Error("Ratchadamri preset missing");
  const n = benchmark.plot.length;
  const centre: [number, number] = [
    benchmark.plot.reduce((s, p) => s + p[0], 0) / n,
    benchmark.plot.reduce((s, p) => s + p[1], 0) / n,
  ];

  it("the official zone map puts the benchmark in พ.5 with FAR 10 and OSR 3 (gazette cross-check)", () => {
    const zones = json("zones-2556.geojson") as Collection;
    const hit = zones.features.find((f) => contains(f.geometry, centre));
    expect(hit?.properties).toMatchObject({ code: "พ.5", far: 10, osr: 3 });
  });

  it.each(PRESETS.map((p) => [p.id, p] as const))(
    "buildings and roads cover the %s preset with about 500 m around it",
    (_id, preset) => {
      const M = 500 / 111_320; // 500 m in degrees of latitude
      for (const path of ["site-buildings.geojson", "site-roads.geojson"]) {
        const [w = 0, s = 0, e = 0, nb = 0] = (json(path) as Collection).bbox ?? [];
        for (const [lng, lat] of preset.plot) {
          const mLng = M / Math.cos((lat * Math.PI) / 180);
          expect(lng - mLng).toBeGreaterThanOrEqual(w);
          expect(lng + mLng).toBeLessThanOrEqual(e);
          expect(lat - M).toBeGreaterThanOrEqual(s);
          expect(lat + M).toBeLessThanOrEqual(nb);
        }
      }
    },
  );

  it("PK-50: building tiles and roads cover the whole พ.5 zone with 500 m around it, with unique building ids", () => {
    expect(tileEntries.length).toBeGreaterThan(0);
    const seenPreset = new Set<number>();
    for (const f of (json("site-buildings.geojson") as Collection).features) {
      const id = f.properties["id"] as number;
      expect(seenPreset.has(id)).toBe(false);
      seenPreset.add(id);
    }
    const seenIds = new Set<number>();
    let [tw, ts, te, tn] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const entry of tileEntries) {
      const fc = json(entry.path) as Collection;
      const [w = 0, s = 0, e = 0, nb = 0] = fc.bbox ?? [];
      tw = Math.min(tw, w);
      ts = Math.min(ts, s);
      te = Math.max(te, e);
      tn = Math.max(tn, nb);
      for (const f of fc.features) {
        const id = f.properties["id"] as number;
        expect(seenIds.has(id)).toBe(false);
        seenIds.add(id);
      }
    }
    const [rw = 0, rs = 0, re = 0, rn = 0] = (json("site-roads.geojson") as Collection).bbox ?? [];
    const [w, s, e, nb] = [Math.max(tw, rw), Math.max(ts, rs), Math.min(te, re), Math.min(tn, rn)];
    const zones = json("zones-2556.geojson") as Collection;
    const p5 = zones.features.filter((f) => f.properties["code"] === "พ.5");
    expect(p5.length).toBeGreaterThan(0);
    const M = 500 / 111_320;
    for (const z of p5) {
      for (const poly of polygonsOf(z.geometry)) {
        for (const ring of poly) {
          for (const [lng = 0, lat = 0] of ring) {
            const mLng = M / Math.cos((lat * Math.PI) / 180);
            expect(lng - mLng).toBeGreaterThanOrEqual(w);
            expect(lng + mLng).toBeLessThanOrEqual(e);
            expect(lat - M).toBeGreaterThanOrEqual(s);
            expect(lat + M).toBeLessThanOrEqual(nb);
          }
        }
      }
    }
  });
});
