// T059 (tests first): loading the site data. Any failure means "site data unavailable", never a
// crash (contracts/site-data.md; Story 5 AC4).
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LngLat } from "../domain/index.ts";
import { covers, loadPlanData, loadSiteData, siteForPlot, type SiteLoad } from "./loaders.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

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

describe("loadSiteData lazy tiles (PK-50 AC2, AC3)", () => {
  const FULL_BBOX = [100.5, 13.7, 100.56, 13.76] as const;
  const TILE_00_BBOX = [100.5, 13.7, 100.53, 13.73] as const;
  const TILE_10_BBOX = [100.53, 13.7, 100.56, 13.73] as const;
  const TILE_01_BBOX = [100.5, 13.73, 100.53, 13.76] as const;
  const TILE_11_BBOX = [100.53, 13.73, 100.56, 13.76] as const;

  const tileFc = (
    bbox: readonly [number, number, number, number],
    id: number,
    lng: number,
    lat: number,
  ) => ({
    type: "FeatureCollection",
    bbox,
    features: [
      {
        type: "Feature",
        properties: { id, h: 28, hs: "bma" },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [lng, lat],
              [lng + 0.0001, lat],
              [lng + 0.0001, lat + 0.0001],
              [lng, lat],
            ],
          ],
        },
      },
    ],
  });

  const tiledManifest = {
    files: [
      entry("site-buildings.geojson"),
      entry("site-roads.geojson"),
      { ...entry("site-buildings-0-0.geojson"), bbox: TILE_00_BBOX },
      { ...entry("site-buildings-1-0.geojson"), bbox: TILE_10_BBOX },
      { ...entry("site-buildings-0-1.geojson"), bbox: TILE_01_BBOX },
      { ...entry("site-buildings-1-1.geojson"), bbox: TILE_11_BBOX },
    ],
  };
  const tiledFiles: Record<string, unknown> = {
    "manifest.json": tiledManifest,
    "site-buildings.geojson": buildingsFc,
    "site-roads.geojson": { ...roadsFc, bbox: FULL_BBOX },
    "site-buildings-0-0.geojson": tileFc(TILE_00_BBOX, 10, 100.515, 13.715),
    "site-buildings-1-0.geojson": tileFc(TILE_10_BBOX, 20, 100.545, 13.715),
    "site-buildings-0-1.geojson": tileFc(TILE_01_BBOX, 30, 100.515, 13.745),
    "site-buildings-1-1.geojson": tileFc(TILE_11_BBOX, 40, 100.545, 13.745),
  };

  function spyFetch(files: Record<string, unknown>) {
    const requested: string[] = [];
    const base = fakeFetch(files);
    const fetchFn: typeof fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      requested.push(url.slice(url.lastIndexOf("/") + 1));
      return base(input, init);
    };
    return { fetchFn, requested };
  }

  // Plot in tile 0-0 (far outside preset BBOX, well inside FULL_BBOX with > 500 m margin).
  const plotIn00: LngLat[] = [
    [100.515, 13.715],
    [100.516, 13.715],
    [100.516, 13.716],
  ];
  // Plot straddling tiles 0-0 and 1-0 (within 500 m of 100.53).
  const plotOnSeam: LngLat[] = [
    [100.529, 13.715],
    [100.531, 13.715],
    [100.531, 13.716],
  ];
  // Plot outside FULL_BBOX.
  const plotOutside: LngLat[] = [
    [100.7, 13.9],
    [100.701, 13.9],
    [100.701, 13.901],
  ];

  it("initial load fetches only manifest, preset buildings and roads (zero tile requests)", async () => {
    const { fetchFn, requested } = spyFetch(tiledFiles);
    const r = await loadSiteData({ fetchFn, base: "/data/" });
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(requested.sort()).toEqual([
      "manifest.json",
      "site-buildings.geojson",
      "site-roads.geojson",
    ]);
    expect(r.data.bbox).toEqual(BBOX);
    expect(r.data.tiles?.fullBBox).toEqual(FULL_BBOX);
  });

  it("lazily fetches only the tiles overlapping a plot + 500 m, and caches them", async () => {
    const { fetchFn, requested } = spyFetch(tiledFiles);
    const r = await loadSiteData({ fetchFn, base: "/data/" });
    if (r.status !== "ok" || !r.data.tiles) throw new Error("expected tiled site data");

    const key = r.data.tiles.keyForPlot(plotIn00);
    expect(key).toBe("site-buildings-0-0.geojson");
    if (!key) throw new Error("expected tile key");
    const first = await r.data.tiles.loadForKey(key);
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    expect(first.data.buildings.features.map((f) => f.properties.id)).toEqual([10]);
    expect(first.data.roads).toBe(r.data.roads);
    expect(requested.filter((n) => n.startsWith("site-buildings-"))).toEqual([
      "site-buildings-0-0.geojson",
    ]);

    // Loading a seam plot reuses cached 0-0 and only fetches 1-0.
    const seamKey = r.data.tiles.keyForPlot(plotOnSeam);
    expect(seamKey).toBe("site-buildings-0-0.geojson,site-buildings-1-0.geojson");
    if (!seamKey) throw new Error("expected seam tile key");
    const second = await r.data.tiles.loadForKey(seamKey);
    expect(second.status).toBe("ok");
    if (second.status !== "ok") return;
    expect(second.data.buildings.features.map((f) => f.properties.id)).toEqual([10, 20]);
    expect(requested.filter((n) => n.startsWith("site-buildings-"))).toEqual([
      "site-buildings-0-0.geojson",
      "site-buildings-1-0.geojson",
    ]);
  });

  it("returns null key for a plot outside fullBBox (or within 500 m of its edge)", async () => {
    const { fetchFn, requested } = spyFetch(tiledFiles);
    const r = await loadSiteData({ fetchFn, base: "/data/" });
    if (r.status !== "ok" || !r.data.tiles) throw new Error("expected tiled site data");
    expect(r.data.tiles.keyForPlot(plotOutside)).toBeNull();
    // 200 m from west edge (100.5) -> fails 500 m margin.
    expect(r.data.tiles.keyForPlot([[100.502, 13.715]])).toBeNull();
    expect(requested.filter((n) => n.startsWith("site-buildings-"))).toEqual([]);
  });

  it("reports SITE_DATA_UNAVAILABLE on missing tile, schema violation (privacy), or malformed JSON, and retries cleanly after failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    // 1. Missing tile (404), then recovers on retry (cache must not be poisoned).
    let failOnce = true;
    const baseFetch = fakeFetch(tiledFiles);
    const flaky: typeof fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith("site-buildings-0-0.geojson") && failOnce) {
        failOnce = false;
        return Promise.resolve(new Response("down", { status: 503 }));
      }
      return baseFetch(input, init);
    };
    const r = await loadSiteData({ fetchFn: flaky, base: "/data" });
    if (r.status !== "ok" || !r.data.tiles) throw new Error("expected tiled site data");
    const key = r.data.tiles.keyForPlot(plotIn00);
    if (!key) throw new Error("expected tile key");
    expect(await r.data.tiles.loadForKey(key)).toMatchObject({
      status: "unavailable",
      code: "SITE_DATA_UNAVAILABLE",
    });
    expect(r.data.tiles.peekForKey(key)).toBeUndefined();
    const retry = await r.data.tiles.loadForKey(key);
    expect(retry.status).toBe("ok");
    if (retry.status === "ok") {
      expect(r.data.tiles.peekForKey(key)).toBe(retry.data);
    }

    // 2. Schema violation (extra personal property) and malformed JSON on lazy tiles.
    const badTile = {
      ...tileFc(TILE_00_BBOX, 10, 100.515, 13.715),
      features: [
        {
          ...tileFc(TILE_00_BBOX, 10, 100.515, 13.715).features[0],
          properties: { id: 10, h: 28, hs: "bma", OWNER: "secret" },
        },
      ],
    };
    for (const override of [badTile, "<html>bad</html>"]) {
      const broken = await loadSiteData({
        fetchFn: fakeFetch({ ...tiledFiles, "site-buildings-0-0.geojson": override }),
        base: "/data/",
      });
      if (broken.status !== "ok" || !broken.data.tiles) throw new Error("expected tiled site data");
      expect(await broken.data.tiles.loadForKey(key)).toMatchObject({
        status: "unavailable",
        code: "SITE_DATA_UNAVAILABLE",
      });
    }
  });

  it("handles caller abort quietly and times out slow tiles on loadForKey", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const baseFetch = fakeFetch(tiledFiles);
    const hangingTile: typeof fetch = (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (url.endsWith("site-buildings-0-0.geojson")) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason as Error);
          });
        });
      }
      return baseFetch(input, init);
    };
    const r = await loadSiteData({ fetchFn: hangingTile, base: "/data/", timeoutMs: 25 });
    if (r.status !== "ok" || !r.data.tiles) throw new Error("expected tiled site data");
    const ctl = new AbortController();
    const aborted = r.data.tiles.loadForKey("site-buildings-0-0.geojson", ctl.signal);
    ctl.abort();
    expect((await aborted).status).toBe("unavailable");
    expect(error).not.toHaveBeenCalled();

    // Without caller abort, timeout triggers SITE_DATA_UNAVAILABLE.
    expect(await r.data.tiles.loadForKey("site-buildings-0-0.geojson")).toMatchObject({
      status: "unavailable",
      code: "SITE_DATA_UNAVAILABLE",
    });
    expect(error).toHaveBeenCalledWith(expect.stringContaining("[site tiles]"), expect.anything());
  });

  it("rejects unknown/empty/traversal keys with zero fetches, deduplicates keys, and bounds tile LRU cache", async () => {
    const { fetchFn, requested } = spyFetch(tiledFiles);
    const r = await loadSiteData({ fetchFn, base: "/data/", maxCachedTiles: 2 });
    if (r.status !== "ok" || !r.data.tiles) throw new Error("expected tiled site data");

    for (const badKey of ["", "../../etc/passwd", "site-buildings-99-99.geojson"]) {
      expect(await r.data.tiles.loadForKey(badKey)).toMatchObject({
        status: "unavailable",
        code: "SITE_OUT_OF_EXTENT",
      });
    }
    expect(requested.filter((n) => n.startsWith("site-buildings-"))).toEqual([]);

    // Duplicate path in key is deduplicated (single fetch, single feature).
    const dup = await r.data.tiles.loadForKey(
      "site-buildings-0-0.geojson,site-buildings-0-0.geojson",
    );
    expect(dup.status === "ok" && dup.data.buildings.features).toHaveLength(1);
    expect(requested.filter((n) => n === "site-buildings-0-0.geojson")).toHaveLength(1);

    // Loading 3 distinct tiles with maxCachedTiles=2 evicts the oldest tile (0-0) and clears merged cache.
    await r.data.tiles.loadForKey("site-buildings-1-0.geojson");
    await r.data.tiles.loadForKey("site-buildings-0-1.geojson");
    expect(r.data.tiles.peekForKey("site-buildings-0-0.geojson")).toBeUndefined();
    await r.data.tiles.loadForKey("site-buildings-0-0.geojson");
    expect(requested.filter((n) => n === "site-buildings-0-0.geojson")).toHaveLength(2);
  });

  it("rejects a manifest whose building tile entry is missing bbox or duplicates a path", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const missingBBox = {
      files: [
        entry("site-buildings.geojson"),
        entry("site-roads.geojson"),
        entry("site-buildings-0-0.geojson"),
      ],
    };
    const duplicateTile = {
      files: [
        entry("site-buildings.geojson"),
        entry("site-roads.geojson"),
        { ...entry("site-buildings-0-0.geojson"), bbox: TILE_00_BBOX },
        { ...entry("site-buildings-0-0.geojson"), bbox: TILE_00_BBOX },
      ],
    };
    for (const badManifest of [missingBBox, duplicateTile]) {
      const r = await loadSiteData({
        fetchFn: fakeFetch({ ...tiledFiles, "manifest.json": badManifest }),
        base: "/data/",
      });
      expect(r).toMatchObject({ status: "unavailable", code: "SITE_DATA_UNAVAILABLE" });
    }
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
