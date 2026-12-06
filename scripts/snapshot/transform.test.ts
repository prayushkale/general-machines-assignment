// T057 (tests first): the pure parts of the snapshot script. Height rule per research R6,
// privacy whitelist per contracts/site-data.md, extent per the Story 5 decision (presets + 600 m).
import { describe, expect, it } from "vitest";
import {
  BMA_BUILDING_FIELDS,
  ESTIMATE_STOREYS,
  STOREY_M,
  arcgisPages,
  arcgisQueryUrl,
  bboxAround,
  unionBBox,
  buildingSource,
  overpassElements,
  pickHeight,
  requireSome,
  ringCentroid,
  roundCoords,
} from "./transform.ts";

describe("pickHeight (research R6)", () => {
  it("uses BMA storeys × 3.5 m when the count is 1–150", () => {
    expect(STOREY_M).toBe(3.5);
    expect(pickHeight(10, undefined)).toEqual({ h: 35, hs: "bma" });
    expect(pickHeight(1, undefined)).toEqual({ h: 3.5, hs: "bma" });
    expect(pickHeight(150, undefined)).toEqual({ h: 525, hs: "bma" });
  });

  it("treats 0, null, the 9998 sentinel and non-integers as unknown", () => {
    for (const bad of [0, null, 9998, 151, 2.5, undefined]) {
      expect(pickHeight(bad, undefined).hs).toBe("estimate");
    }
  });

  it("falls back to OSM height (metres), then OSM building:levels × 3.5 m", () => {
    expect(pickHeight(0, { height: "42" })).toEqual({ h: 42, hs: "osm" });
    expect(pickHeight(null, { height: "42.5 m" })).toEqual({ h: 42.5, hs: "osm" });
    expect(pickHeight(undefined, { "building:levels": "4" })).toEqual({ h: 14, hs: "osm" });
    expect(pickHeight(undefined, { height: "tall", "building:levels": "2" })).toEqual({
      h: 7,
      hs: "osm",
    });
  });

  it("valid BMA storeys win over OSM tags", () => {
    expect(pickHeight(5, { height: "99" })).toEqual({ h: 17.5, hs: "bma" });
  });

  it("estimates 3 storeys × 3.5 m when nothing is known", () => {
    expect(ESTIMATE_STOREYS).toBe(3);
    expect(pickHeight(undefined, {})).toEqual({ h: 10.5, hs: "estimate" });
  });
});

describe("arcgisQueryUrl (privacy whitelist)", () => {
  it("asks the BMA building layer for the whitelisted fields only", () => {
    expect(BMA_BUILDING_FIELDS).toEqual(["OBJECTID", "BL_NSTOREY"]);
    const url = new URL(
      arcgisQueryUrl("https://example.test/MapServer/0", {
        outFields: BMA_BUILDING_FIELDS,
        bbox: [100.5, 13.7, 100.6, 13.8],
        offset: 2000,
      }),
    );
    expect(url.pathname).toBe("/MapServer/0/query");
    expect(url.searchParams.get("outFields")).toBe("OBJECTID,BL_NSTOREY");
    expect(url.searchParams.get("outFields")).not.toContain("*");
    expect(url.searchParams.get("f")).toBe("geojson");
    expect(url.searchParams.get("outSR")).toBe("4326");
    expect(url.searchParams.get("inSR")).toBe("4326");
    expect(url.searchParams.get("geometry")).toBe("100.5,13.7,100.6,13.8");
    expect(url.searchParams.get("resultOffset")).toBe("2000");
  });

  it("can query the whole layer (no bbox) for the city-wide zone map", () => {
    const url = new URL(
      arcgisQueryUrl("https://example.test/MapServer/8", { outFields: ["LUP_ZONE"], offset: 0 }),
    );
    expect(url.searchParams.get("where")).toBe("1=1");
    expect(url.searchParams.has("geometry")).toBe(false);
  });
});

describe("bboxAround", () => {
  it("is the box around all points plus the margin in metres", () => {
    const [w, s, e, n] = bboxAround(
      [
        [100.54, 13.745],
        [100.53, 13.728],
      ],
      600,
    );
    const dLat = 600 / 111_320;
    expect(s).toBeCloseTo(13.728 - dLat, 6);
    expect(n).toBeCloseTo(13.745 + dLat, 6);
    expect(w).toBeLessThan(100.53 - dLat); // a degree of longitude is shorter than one of latitude
    expect(e).toBeGreaterThan(100.54 + dLat);
  });

  it("refuses an empty point list (it would give an infinite extent)", () => {
    expect(() => bboxAround([], 500)).toThrow(/no points/);
  });
});

describe("arcgisPages (paging that cannot run forever or lie)", () => {
  const f = (n: number) => ({ properties: { n }, geometry: null });
  /** A fake server answering page by page from `pages` (by offset). */
  const server = (pages: Record<number, unknown>) => (offset: number) =>
    Promise.resolve(pages[offset] ?? { features: [] });

  it("collects every page until an empty one", async () => {
    const all = await arcgisPages(
      server({ 0: { features: [f(1), f(2)] }, 2: { features: [f(3)] } }),
    );
    expect(all).toEqual([f(1), f(2), f(3)]);
  });

  it("throws on an ArcGIS error or an answer without a features list (soft block, HTML page)", async () => {
    await expect(arcgisPages(server({ 0: { error: { code: 400 } } }))).rejects.toThrow(/ArcGIS/);
    await expect(arcgisPages(server({ 0: { message: "blocked" } }))).rejects.toThrow(/features/);
  });

  it("throws when the server repeats a page (paging ignored) instead of looping", async () => {
    const same = () => Promise.resolve({ features: [f(1), f(2)] });
    await expect(arcgisPages(same)).rejects.toThrow(/same page/);
  });

  it("stops at maxPages", async () => {
    let n = 0;
    const endless = () => Promise.resolve({ features: [f(++n)] });
    await expect(arcgisPages(endless, { maxPages: 3 })).rejects.toThrow(/3 pages/);
  });
});

describe("overpassElements", () => {
  it("returns the elements of a complete answer", () => {
    expect(overpassElements({ elements: [{ id: 1 }] })).toEqual([{ id: 1 }]);
  });

  it("throws on a cut-off answer (HTTP 200 with a runtime remark) or no elements list", () => {
    expect(() =>
      overpassElements({ elements: [], remark: 'runtime error: Query timed out in "query"' }),
    ).toThrow(/timed out/);
    expect(() => overpassElements({})).toThrow(/elements/);
  });
});

describe("requireSome", () => {
  it("passes a non-empty list through and refuses an empty one", () => {
    expect(requireSome("roads", [1])).toEqual([1]);
    expect(() => requireSome("roads", [])).toThrow(/no roads/);
  });
});

describe("buildingSource (what the manifest says)", () => {
  it("names BMA only when BMA footprints were really used", () => {
    expect(buildingSource(12)).toBe("bma+osm");
    expect(buildingSource(0)).toBe("osm");
  });
});

describe("ringCentroid", () => {
  it("averages the corners once (a closed ring repeats its first point)", () => {
    const closed: [number, number][] = [
      [0, 0],
      [4, 0],
      [4, 2],
      [0, 2],
      [0, 0],
    ];
    expect(ringCentroid(closed)).toEqual([2, 1]);
    expect(ringCentroid(closed.slice(0, 4))).toEqual([2, 1]);
  });
});

describe("roundCoords", () => {
  it("rounds nested coordinates to 7 decimals (about 1 cm)", () => {
    expect(
      roundCoords([
        [
          [100.123456789, 13.987654321],
          [1, 2],
        ],
      ]),
    ).toEqual([
      [
        [100.1234568, 13.9876543],
        [1, 2],
      ],
    ]);
  });
});

describe("unionBBox (PK-57: the pa5 extent still covers the Ratchadamri example)", () => {
  it("covers both boxes", () => {
    expect(unionBBox([100.51, 13.71, 100.56, 13.75], [100.53, 13.74, 100.57, 13.76])).toEqual([
      100.51, 13.71, 100.57, 13.76,
    ]);
  });

  it("is the outer box when one holds the other", () => {
    const outer = [100.5, 13.7, 100.6, 13.8] as const;
    expect(unionBBox(outer, [100.54, 13.74, 100.55, 13.75])).toEqual(outer);
  });
});
