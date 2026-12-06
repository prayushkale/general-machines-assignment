// T059 (tests first): loading the site data. Any failure means "site data unavailable", never a
// crash (contracts/site-data.md; Story 5 AC4).
import { describe, expect, it } from "vitest";
import type { LngLat } from "../domain/index.ts";
import { covers, loadSiteData, siteForPlot, type SiteLoad } from "./loaders.ts";

const BBOX = [100.53, 13.74, 100.55, 13.75] as const;
const buildingsFc = {
  type: "FeatureCollection",
  bbox: BBOX,
  features: [
    {
      type: "Feature",
      properties: { id: 1, h: 35, hs: "bma" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [100.54, 13.745],
            [100.5401, 13.745],
            [100.5401, 13.7451],
            [100.54, 13.745],
          ],
        ],
      },
    },
  ],
};
const roadsFc = {
  type: "FeatureCollection",
  bbox: BBOX,
  features: [
    {
      type: "Feature",
      properties: { id: 1, name: "Ratchadamri Road" },
      geometry: {
        type: "LineString",
        coordinates: [
          [100.54, 13.74],
          [100.54, 13.75],
        ],
      },
    },
  ],
};
const entry = (path: string) => ({
  path,
  bytes: 1,
  sha256: "0".repeat(64),
  source: "osm",
  layer: "test",
  fetchedAt: "2026-12-06T09:00:00Z",
  licence: "test",
  featureCount: 1,
});
const manifest = {
  files: [entry("site-buildings.geojson"), entry("site-roads.geojson")],
};

/** A fake fetch serving the given files (by name), 404 for anything else. */
function fakeFetch(files: Record<string, unknown>): typeof fetch {
  return (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const name = url.slice(url.lastIndexOf("/") + 1);
    const body = files[name];
    return Promise.resolve(
      body === undefined
        ? new Response("not found", { status: 404 })
        : new Response(typeof body === "string" ? body : JSON.stringify(body)),
    );
  };
}

const all = {
  "manifest.json": manifest,
  "site-buildings.geojson": buildingsFc,
  "site-roads.geojson": roadsFc,
};

describe("loadSiteData", () => {
  it("loads buildings and roads named in the manifest", async () => {
    const r = await loadSiteData(fakeFetch(all), "/data/");
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.data.buildings.features).toHaveLength(1);
    expect(r.data.roads.features).toHaveLength(1);
    expect(r.data.bbox).toEqual(BBOX);
  });

  it.each([
    ["the manifest is missing", { ...all, "manifest.json": undefined }],
    ["a data file is missing", { ...all, "site-roads.geojson": undefined }],
    ["a file is not JSON", { ...all, "site-buildings.geojson": "<html>" }],
    [
      "a file fails its schema",
      {
        ...all,
        "site-buildings.geojson": {
          ...buildingsFc,
          features: [
            { ...buildingsFc.features[0], properties: { id: 1, h: 35, hs: "bma", OWNER: "x" } },
          ],
        },
      },
    ],
    ["the manifest does not list a file", { ...all, "manifest.json": { files: [] } }],
  ])("is unavailable (no throw) when %s", async (_why, files) => {
    const r = await loadSiteData(fakeFetch(files), "/data/");
    expect(r).toMatchObject({ status: "unavailable", code: "SITE_DATA_UNAVAILABLE" });
  });

  it("is unavailable when fetch itself rejects (offline)", async () => {
    const r = await loadSiteData(() => Promise.reject(new TypeError("offline")), "/data/");
    expect(r).toMatchObject({ status: "unavailable", code: "SITE_DATA_UNAVAILABLE" });
  });
});

describe("covers / siteForPlot", () => {
  const inside: LngLat[] = [
    [100.54, 13.745],
    [100.541, 13.745],
    [100.541, 13.746],
  ];
  const outside: LngLat[] = [
    [100.6, 13.8],
    [100.601, 13.8],
    [100.601, 13.801],
  ];
  const straddling: LngLat[] = [
    [100.549, 13.745],
    [100.551, 13.745],
    [100.551, 13.746],
  ];

  it("a plot is covered only when every corner is inside the data's extent", () => {
    expect(covers(BBOX, inside)).toBe(true);
    expect(covers(BBOX, outside)).toBe(false);
    expect(covers(BBOX, straddling)).toBe(false);
  });

  it("a plot outside the extent gets SITE_DATA_UNAVAILABLE for that plot only", async () => {
    const load: SiteLoad = await loadSiteData(fakeFetch(all), "/data/");
    expect(siteForPlot(load, inside).status).toBe("ok");
    expect(siteForPlot(load, outside)).toMatchObject({
      status: "unavailable",
      code: "SITE_DATA_UNAVAILABLE",
    });
    expect(load.status).toBe("ok");
  });
});
