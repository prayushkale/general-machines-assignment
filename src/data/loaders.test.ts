// T059 (tests first): loading the site data. Any failure means "site data unavailable", never a
// crash (contracts/site-data.md; Story 5 AC4).
import { describe, expect, it, vi } from "vitest";
import type { LngLat } from "../domain/index.ts";
import { covers, loadPlanData, loadSiteData, siteForPlot, type SiteLoad } from "./loaders.ts";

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
    const r = await loadSiteData({ fetchFn: fakeFetch(all), base: "/data/" });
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
    const r = await loadSiteData({ fetchFn: fakeFetch(files), base: "/data/" });
    expect(r).toMatchObject({ status: "unavailable", code: "SITE_DATA_UNAVAILABLE" });
  });

  it("is unavailable when fetch itself rejects (offline)", async () => {
    const r = await loadSiteData({
      fetchFn: () => Promise.reject(new TypeError("offline")),
      base: "/data/",
    });
    expect(r).toMatchObject({ status: "unavailable", code: "SITE_DATA_UNAVAILABLE" });
  });

  /** A fetch that never answers, but gives up when its signal aborts (like the real one). */
  const hangingFetch: typeof fetch = (_input, init) =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => {
        reject(init.signal?.reason as Error);
      });
    });

  it("is unavailable when the data is too slow (timeout), instead of loading forever", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = await loadSiteData({ fetchFn: hangingFetch, base: "/data/", timeoutMs: 20 });
    expect(r).toMatchObject({ status: "unavailable", code: "SITE_DATA_UNAVAILABLE" });
  });

  it("stops quietly when the caller aborts (the stage went away)", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ctl = new AbortController();
    const pending = loadSiteData({ fetchFn: hangingFetch, base: "/data/", signal: ctl.signal });
    ctl.abort();
    expect((await pending).status).toBe("unavailable");
    expect(error).not.toHaveBeenCalled();
  });

  it("the extent is where both files have data (the overlap of their bboxes)", async () => {
    const smallerRoads = { ...roadsFc, bbox: [100.535, 13.738, 100.56, 13.748] };
    const r = await loadSiteData({
      fetchFn: fakeFetch({ ...all, "site-roads.geojson": smallerRoads }),
      base: "/data/",
    });
    expect(r.status === "ok" && r.data.bbox).toEqual([100.535, 13.74, 100.55, 13.748]);
  });
});

describe("loadPlanData", () => {
  it("a failure is unavailable, logged with context (Stage 9 nit)", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const r = await loadPlanData({
      fetchFn: () => Promise.reject(new TypeError("offline")),
      base: "/data/",
    });
    expect(r).toMatchObject({ status: "unavailable" });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("[plan data]"), expect.any(Error));
    error.mockRestore();
  });
});

describe("covers / siteForPlot", () => {
  // In the middle of BBOX: at least 545 m from every edge.
  const inside: LngLat[] = [
    [100.54, 13.7449],
    [100.541, 13.7449],
    [100.541, 13.7451],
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

  it("a corner exactly on the extent's edge counts as inside", () => {
    expect(covers(BBOX, [[100.53, 13.74]])).toBe(true);
    expect(covers(BBOX, [[100.55, 13.75]])).toBe(true);
  });

  it("with a margin, every corner needs that many metres of data around it", () => {
    // 13.7449 is about 545 m from the south edge and 567 m from the north edge.
    expect(covers(BBOX, inside, 500)).toBe(true);
    expect(covers(BBOX, inside, 600)).toBe(false);
    // 0.004° of latitude (about 445 m) from the north edge: covered, but not with 500 m around.
    const nearEdge: LngLat[] = [[100.54, 13.746]];
    expect(covers(BBOX, nearEdge)).toBe(true);
    expect(covers(BBOX, nearEdge, 500)).toBe(false);
  });

  it("a plot outside the extent (or within 500 m of its edge) gets SITE_OUT_OF_EXTENT", async () => {
    const load: SiteLoad = await loadSiteData({ fetchFn: fakeFetch(all), base: "/data/" });
    expect(siteForPlot(load, inside).status).toBe("ok");
    for (const plot of [outside, [[100.54, 13.746]] as LngLat[]]) {
      expect(siteForPlot(load, plot)).toMatchObject({
        status: "unavailable",
        code: "SITE_OUT_OF_EXTENT",
      });
    }
    expect(load.status).toBe("ok");
  });
});
