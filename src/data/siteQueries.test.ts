// Story 6 AC2, AC7 (T064): the zone under a drawn plot (FR-005), the road edge it most likely
// faces with a right-of-way prefill (FR-006, FR-007, research R5), and the station flag (FR-008,
// user decision 2026-12-06: Yes only when the whole plot is inside a 500 m station buffer).
import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { PRESETS } from "../state/presets.ts";
import {
  RoadsSchema,
  StationsSchema,
  ZonesSchema,
  type RoadCollection,
  type StationCollection,
  type ZoneCollection,
} from "./schemas.ts";
import {
  detectZone,
  prefillRoadWidth,
  resolveZone,
  stationCoversPlot,
  suggestRoad,
} from "./siteQueries.ts";

const ORIGIN: LngLat = [100.5408, 13.7453];
const ll = (p: Vec2): [number, number] => [...toLngLat(ORIGIN, p)];
/** A closed lng/lat ring from local metres. */
const ring = (pts: Vec2[]): [number, number][] => [...pts, pts[0] as Vec2].map(ll);
const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] =>
  ring([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]);
/** A 32-sided circle (station buffers are polygons). */
const circle = (cx: number, cy: number, r: number): [number, number][] =>
  ring(
    Array.from({ length: 32 }, (_, i): Vec2 => {
      const a = (i / 32) * 2 * Math.PI;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    }),
  );

/** The plot: 40 m × 40 m centred on ORIGIN. Edges 0 south, 1 east, 2 north, 3 west. */
const PLOT: LngLat[] = rect(-20, -20, 20, 20).slice(0, 4);

function zones(list: { code: string; ring: [number, number][] }[]): ZoneCollection {
  return {
    type: "FeatureCollection",
    features: list.map(({ code, ring: r }) => ({
      type: "Feature",
      properties: { code, subZone: `${code}-1`, far: 10, osr: 3 },
      geometry: { type: "Polygon", coordinates: [r] },
    })),
  };
}

describe("detectZone", () => {
  it("finds the zone the plot sits in", () => {
    const z = zones([
      { code: "ย.3", ring: rect(200, 200, 400, 400) },
      { code: "พ.5", ring: rect(-100, -100, 100, 100) },
    ]);
    expect(detectZone(z, PLOT)).toMatchObject({ code: "พ.5", subZone: "พ.5-1" });
  });

  it("a plot across a zone line takes the zone holding most of its area", () => {
    // พ.5 covers x < 10 (30 m of the 40 m width), ย.8 covers x ≥ 10.
    const z = zones([
      { code: "ย.8", ring: rect(10, -100, 200, 100) },
      { code: "พ.5", ring: rect(-200, -100, 10, 100) },
    ]);
    expect(detectZone(z, PLOT)?.code).toBe("พ.5");
  });

  it("reads MultiPolygon zones", () => {
    const z: ZoneCollection = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { code: "ย.10", subZone: "ย.10-2", far: 7, osr: 4.5 },
          geometry: {
            type: "MultiPolygon",
            coordinates: [[rect(500, 500, 600, 600)], [rect(-50, -50, 50, 50)]],
          },
        },
      ],
    };
    expect(detectZone(z, PLOT)?.code).toBe("ย.10");
  });

  it("a plot touching no zone is outside the plan area (null)", () => {
    const z = zones([{ code: "พ.5", ring: rect(1000, 1000, 1100, 1100) }]);
    expect(detectZone(z, PLOT)).toBeNull();
  });
});

describe("resolveZone (AC7)", () => {
  it("a detected zone with loaded rules is used as is", () => {
    expect(resolveZone({ code: "พ.5" }, null)).toEqual({
      code: "พ.5",
      whatIf: false,
      outside: false,
    });
  });

  it("a detected zone without loaded rules is a พ.5 what-if", () => {
    expect(resolveZone({ code: "ย.3" }, null)).toEqual({
      code: "พ.5",
      whatIf: true,
      outside: false,
    });
  });

  it("outside the plan area is a พ.5 what-if with the outside flag", () => {
    expect(resolveZone(null, null)).toEqual({ code: "พ.5", whatIf: true, outside: true });
  });

  it("the user's override sets the rules but stays a what-if unless it is the plot's own zone (FR-054)", () => {
    expect(resolveZone({ code: "ย.3" }, "พ.5")).toEqual({
      code: "พ.5",
      whatIf: true,
      outside: false,
    });
    expect(resolveZone(null, "พ.5")).toEqual({ code: "พ.5", whatIf: true, outside: true });
    // Zone map unavailable or still reading: the shell passes an empty code.
    expect(resolveZone({ code: "" }, "พ.5")).toEqual({ code: "พ.5", whatIf: true, outside: false });
    expect(resolveZone({ code: "พ.5" }, "พ.5")).toEqual({
      code: "พ.5",
      whatIf: false,
      outside: false,
    });
  });

  it("ย.10 is loaded: detected ย.10 uses its own rules; overriding พ.5 to ย.10 is a what-if (PK-47)", () => {
    expect(resolveZone({ code: "ย.10" }, null)).toEqual({
      code: "ย.10",
      whatIf: false,
      outside: false,
    });
    expect(resolveZone({ code: "พ.5" }, "ย.10")).toEqual({
      code: "ย.10",
      whatIf: true,
      outside: false,
    });
    expect(resolveZone({ code: "ย.10" }, "ย.10")).toEqual({
      code: "ย.10",
      whatIf: false,
      outside: false,
    });
  });
});

function roads(
  list: { id: number; line: Vec2[]; lanes?: number; name?: string }[],
): RoadCollection {
  return {
    type: "FeatureCollection",
    bbox: [100.5, 13.7, 100.6, 13.8],
    features: list.map(({ id, line, lanes, name }) => ({
      type: "Feature",
      properties: {
        id,
        ...(name === undefined ? {} : { name }),
        ...(lanes === undefined ? {} : { lanes, ls: "osm" as const }),
      },
      geometry: { type: "LineString", coordinates: line.map(ll) },
    })),
  };
}

describe("suggestRoad", () => {
  it("suggests the edge facing the nearest road and returns that road", () => {
    const r = roads([
      {
        id: 1,
        name: "Far Road",
        lanes: 6,
        line: [
          [-300, -80],
          [300, -80],
        ],
      },
      {
        id: 2,
        name: "Near Road",
        lanes: 4,
        line: [
          [35, -300],
          [35, 300],
        ],
      },
    ]);
    const s = suggestRoad(r, PLOT);
    expect(s.edge).toBe(1);
    expect(s.road).toMatchObject({ id: 2, name: "Near Road", lanes: 4 });
  });

  it("reads MultiLineString roads", () => {
    const r: RoadCollection = {
      type: "FeatureCollection",
      bbox: [100.5, 13.7, 100.6, 13.8],
      features: [
        {
          type: "Feature",
          properties: { id: 7 },
          geometry: {
            type: "MultiLineString",
            coordinates: [
              [ll([-300, 300]), ll([-290, 300])],
              [ll([-100, 30]), ll([100, 30])],
            ],
          },
        },
      ],
    };
    expect(suggestRoad(r, PLOT)).toMatchObject({ edge: 2, road: { id: 7 } });
  });

  it("on a corner plot, picks the edge facing the widest adjacent road (PK-64 §S10 AC2)", () => {
    const r = roads([
      {
        id: 1,
        name: "Soi",
        lanes: 2,
        line: [
          [30, -300],
          [30, 300],
        ],
      },
      {
        id: 2,
        name: "Main Road",
        lanes: 6,
        line: [
          [-300, -38],
          [300, -38],
        ],
      },
    ]);
    // The soi is nearer (10 m off the east edge) but the main road (18 m off the south edge) is
    // wider and still adjacent.
    expect(suggestRoad(r, PLOT)).toMatchObject({ edge: 0, road: { id: 2, name: "Main Road" } });
  });

  it("keeps the soi in front when a wider road runs behind another lot (Stage 9)", () => {
    const r = roads([
      {
        id: 1,
        name: "Soi",
        lanes: 2,
        line: [
          [-300, -25],
          [300, -25],
        ],
      },
      {
        id: 2,
        name: "Main Road",
        lanes: 4,
        line: [
          [-300, 40],
          [300, 40],
        ],
      },
    ]);
    // The soi is 5 m off the south edge; the 4-lane road is 20 m behind the north edge.
    expect(suggestRoad(r, PLOT)).toMatchObject({ edge: 0, road: { id: 1 } });
  });

  it("a nearer road with no lane count is not passed over for a mapped road no wider", () => {
    const r = roads([
      {
        id: 1,
        name: "Unmapped Lanes Road",
        line: [
          [-300, -25],
          [300, -25],
        ],
      },
      {
        id: 2,
        name: "Two Lane Road",
        lanes: 2,
        line: [
          [29, -300],
          [29, 300],
        ],
      },
    ]);
    expect(suggestRoad(r, PLOT)).toMatchObject({ edge: 0, road: { id: 1 } });
  });

  it("ignores roads more than 100 m away: no suggestion", () => {
    const r = roads([
      {
        id: 1,
        lanes: 4,
        line: [
          [-300, 200],
          [300, 200],
        ],
      },
    ]);
    expect(suggestRoad(r, PLOT)).toEqual({ edge: -1, road: null });
  });
});

describe("prefillRoadWidth (FR-007, research R5)", () => {
  it("a road with a lane count gives an estimate that needs confirming", () => {
    expect(prefillRoadWidth({ id: 1, name: "Rama I Road", lanes: 4 })).toEqual({
      roadWidthM: 20,
      source: "estimate",
      note: "Estimate from 4 lanes, confirm",
    });
  });

  it("no lane count: the width is empty, required and unset", () => {
    expect(prefillRoadWidth({ id: 1, name: "Soi 4" })).toEqual({
      roadWidthM: null,
      source: "unset",
      note: "No width in the map data; enter the right-of-way",
    });
  });

  it("no road: the note says why, so the user knows to pick the edge (Stage 9 B6)", () => {
    const note = (why?: Parameters<typeof prefillRoadWidth>[1]) => prefillRoadWidth(null, why).note;
    expect(note()).toBe("No mapped road near the plot; pick the road edge and enter the width");
    expect(note("no-site-data")).toBe(
      "Road data unavailable; pick the road edge and enter the width",
    );
    expect(note("failed")).toBe("Couldn't read the road here; pick the edge and enter the width");
    expect(prefillRoadWidth(null).source).toBe("unset");
  });
});

describe("stationCoversPlot (FR-008, whole plot inside a buffer)", () => {
  const stations = (rings: [number, number][][]): StationCollection => ({
    type: "FeatureCollection",
    features: rings.map((r) => ({
      type: "Feature",
      properties: { name: "Station", type: "BTS" },
      geometry: { type: "Polygon", coordinates: [r] },
    })),
  });

  it("Yes when the whole plot is inside one buffer", () => {
    expect(stationCoversPlot(stations([circle(100, 0, 500)]), PLOT)).toBe(true);
  });

  it("No when the plot is only partly inside", () => {
    // Buffer edge at x = 0 cuts the plot in half.
    expect(stationCoversPlot(stations([circle(-500, 0, 500)]), PLOT)).toBe(false);
  });

  it("Yes when two overlapping buffers cover it together", () => {
    expect(stationCoversPlot(stations([circle(-490, 0, 500), circle(490, 0, 500)]), PLOT)).toBe(
      true,
    );
  });

  it("No when no buffer is near", () => {
    expect(stationCoversPlot(stations([circle(3000, 0, 500)]), PLOT)).toBe(false);
  });
});

describe("on the committed snapshot", () => {
  const DATA = new URL("../../public/data/", import.meta.url);
  const read = <S extends v.GenericSchema>(name: string, schema: S) =>
    v.parse(schema, JSON.parse(readFileSync(new URL(name, DATA), "utf8")));
  const zoneData = read("zones-2556.geojson", ZonesSchema);
  const roadData = read("site-roads.geojson", RoadsSchema);
  const stationData = read("stations-500m.geojson", StationsSchema);

  it.each(PRESETS.map((p) => [p.id, p] as const))("%s: detected zone is the preset's", (_id, p) => {
    expect(detectZone(zoneData, p.plot)?.code).toBe(p.zone);
  });

  it("Ratchadamri: the suggested edge is the preset's frontage, on Ratchadamri Road", () => {
    const p = PRESETS.find((x) => x.id === "ratchadamri");
    if (!p) throw new Error("no ratchadamri preset");
    const s = suggestRoad(roadData, p.plot);
    expect(s.edge).toBe(p.frontageEdge);
    expect(s.road?.name).toMatch(/Ratchadamri/);
  });

  it("a plot in the Gulf of Thailand is outside the plan area", () => {
    const sea: LngLat[] = [
      [100.9, 13.2],
      [100.901, 13.2],
      [100.901, 13.201],
    ];
    expect(detectZone(zoneData, sea)).toBeNull();
    expect(stationCoversPlot(stationData, sea)).toBe(false);
  });

  // A generous budget: this guards against an accidental O(n²) blow-up, not machine speed
  // (the target is well under 100 ms; a loaded CI runner must not fail it).
  it("the queries are quick enough to run on every corner drop (< 1 s each)", () => {
    const p = PRESETS[0];
    if (!p) throw new Error("no preset");
    for (const query of [
      () => detectZone(zoneData, p.plot),
      () => suggestRoad(roadData, p.plot),
      () => stationCoversPlot(stationData, p.plot),
    ]) {
      const t = performance.now();
      query();
      expect(performance.now() - t).toBeLessThan(1_000);
    }
  });
});
