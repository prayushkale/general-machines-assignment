// Story 5 AC2 and AC3: buildings standing on the plot are hidden (the site is assumed cleared),
// and the counter says how many heights come from map data versus the 3-storey estimate.
import { describe, expect, it } from "vitest";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import type { BuildingCollection } from "./schemas.ts";
import { buildingsInPlot, heightCounts } from "./site.ts";

const ORIGIN: LngLat = [100.5408, 13.7453];
/** A rectangle in local metres about ORIGIN, as a closed lng/lat ring. */
const rect = (x0: number, y0: number, x1: number, y1: number): [number, number][] => {
  const pts: Vec2[] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ];
  return pts.map((p) => [...toLngLat(ORIGIN, p)]);
};

/** The plot: 40 m × 40 m centred on ORIGIN (open ring, like Scenario.plot). */
const PLOT = rect(-20, -20, 20, 20).slice(0, 4);

type Hs = "bma" | "osm" | "estimate";
function fc(list: { id: number; ring: [number, number][]; hs?: Hs }[]): BuildingCollection {
  return {
    type: "FeatureCollection",
    bbox: [100.53, 13.74, 100.55, 13.75],
    features: list.map(({ id, ring, hs = "bma" }) => ({
      type: "Feature",
      properties: { id, h: 10.5, hs },
      geometry: { type: "Polygon", coordinates: [ring] },
    })),
  };
}

describe("buildingsInPlot", () => {
  it("hides a building wholly inside the plot", () => {
    expect(buildingsInPlot(fc([{ id: 1, ring: rect(-5, -5, 5, 5) }]), PLOT)).toEqual(new Set([1]));
  });

  it("hides a building mostly on the plot (80 % inside)", () => {
    expect(buildingsInPlot(fc([{ id: 2, ring: rect(12, -5, 22, 5) }]), PLOT)).toEqual(new Set([2]));
  });

  it("keeps a neighbour that only grazes the plot edge (10 % inside)", () => {
    expect(buildingsInPlot(fc([{ id: 3, ring: rect(19, -5, 29, 5) }]), PLOT)).toEqual(new Set());
  });

  it("keeps buildings fully outside the plot", () => {
    const list = [
      { id: 4, ring: rect(30, 30, 50, 50) },
      { id: 5, ring: rect(-100, -100, -60, -60) },
    ];
    expect(buildingsInPlot(fc(list), PLOT)).toEqual(new Set());
  });

  it("checks every polygon of a MultiPolygon footprint", () => {
    const multi: BuildingCollection = {
      ...fc([]),
      features: [
        {
          type: "Feature",
          properties: { id: 6, h: 10, hs: "osm" },
          geometry: {
            type: "MultiPolygon",
            coordinates: [[rect(60, 60, 70, 70)], [rect(-8, -8, 8, 8)]], // 256 of 356 m² on the plot
          },
        },
      ],
    };
    expect(buildingsInPlot(multi, PLOT)).toEqual(new Set([6]));
  });

  it("hides a building exactly half on the plot (the 50 % line counts as on it)", () => {
    expect(buildingsInPlot(fc([{ id: 7, ring: rect(10, -5, 30, 5) }]), PLOT)).toEqual(new Set([7]));
  });

  it("measures a courtyard building by its built area, not its outline", () => {
    // A 60 × 60 m outline whose 50 × 50 m courtyard holds the whole 40 × 40 m plot: none of the
    // 1,100 m² built ring is on the plot, so it stays (an outline-only check would hide it).
    const courtyard: BuildingCollection = {
      ...fc([]),
      features: [
        {
          type: "Feature",
          properties: { id: 8, h: 10, hs: "bma" },
          geometry: {
            type: "Polygon",
            coordinates: [rect(-30, -30, 30, 30), rect(-25, -25, 25, 25)],
          },
        },
      ],
    };
    expect(buildingsInPlot(courtyard, PLOT)).toEqual(new Set());
  });

  it("skips a zero-area footprint and an empty collection", () => {
    const flat = rect(-5, 0, 5, 0);
    expect(buildingsInPlot(fc([{ id: 9, ring: flat }]), PLOT)).toEqual(new Set());
    expect(buildingsInPlot(fc([]), PLOT)).toEqual(new Set());
    expect(heightCounts(fc([]), new Set())).toEqual({ measured: 0, estimated: 0 });
  });
});

describe("heightCounts", () => {
  const list = fc([
    { id: 1, ring: rect(-5, -5, 5, 5), hs: "bma" },
    { id: 2, ring: rect(30, 30, 40, 40), hs: "bma" },
    { id: 3, ring: rect(50, 50, 60, 60), hs: "osm" },
    { id: 4, ring: rect(70, 70, 80, 80), hs: "estimate" },
    { id: 5, ring: rect(90, 90, 99, 99), hs: "estimate" },
  ]);

  it("counts map-data heights (BMA + OSM) versus estimates", () => {
    expect(heightCounts(list, new Set())).toEqual({ measured: 3, estimated: 2 });
  });

  it("leaves out the hidden buildings on the plot", () => {
    expect(heightCounts(list, new Set([1, 4]))).toEqual({ measured: 2, estimated: 1 });
  });
});
