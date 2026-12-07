// PK-64 (tests first): the "possibly vacant" lots in the app (spec 002 §S10): the file's schema
// and loader, nearest-first order from the map centre (AC3), and a lot's outline turned into plot
// corners (AC2).
import { describe, expect, it, vi } from "vitest";
import {
  MAX_CORNERS,
  plotArea,
  toLngLat,
  validatePlot,
  type LngLat,
  type Vec2,
} from "../domain/index.ts";
import { loadVacantLots } from "./loaders.ts";
import type { VacantLotCollection } from "./schemas.ts";
import {
  LOT_LABEL,
  lotCentre,
  lotLabel,
  lotCorners,
  lotKindLabel,
  nearestFirst,
  type VacantLot,
} from "./vacantLots.ts";

const ORIGIN: LngLat = [100.5408, 13.7453];
const ll = (p: Vec2): [number, number] => [...toLngLat(ORIGIN, p)];
const closed = (pts: Vec2[]) => [...pts, pts[0] as Vec2].map(ll);
const lot = (id: number, pts: Vec2[], kind: VacantLot["properties"]["kind"] = "construction") =>
  ({
    type: "Feature",
    properties: { id, osm: `way/${String(id)}`, kind },
    geometry: { type: "Polygon", coordinates: [closed(pts)] },
  }) satisfies VacantLot;
const rect = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];
const fc = (features: VacantLot[]): VacantLotCollection => ({
  type: "FeatureCollection",
  features,
});

describe("lotLabel (PK-106 AC5)", () => {
  it("is the OSM label until the lots carry a review date", () => {
    expect(lotLabel(undefined)).toBe(LOT_LABEL);
  });

  it("names the review date once the lots were checked on satellite / Street View", () => {
    expect(lotLabel("2026-12-08T09:30:00.000Z")).toBe(
      "Checked on satellite/Street View (8 Dec 2026); confirm on site",
    );
  });
});

describe("LOT_LABEL (AC4)", () => {
  it("says what the data is and is not", () => {
    expect(LOT_LABEL).toBe("Possibly vacant (OpenStreetMap), not checked on site");
  });

  it("names each kind in plain English", () => {
    expect(lotKindLabel("construction")).toBe("Construction site");
    expect(lotKindLabel("building-construction")).toBe("Building under construction");
    expect(lotKindLabel("brownfield")).toBe("Disused land (brownfield)");
    expect(lotKindLabel("greenfield")).toBe("Land set for building (greenfield)");
  });
});

describe("nearestFirst (AC3)", () => {
  it("orders lots by distance from the map centre, nearest first", () => {
    const lots = fc([
      lot(1, rect(300, 0, 320, 20)),
      lot(2, rect(-60, -10, -40, 10)),
      lot(3, rect(100, 100, 120, 120)),
    ]);
    expect(nearestFirst(lots, ORIGIN)).toEqual([1, 2, 0]);
  });

  it("is empty for no lots", () => {
    expect(nearestFirst(fc([]), ORIGIN)).toEqual([]);
  });
});

describe("lotCentre", () => {
  it("is the middle of the lot's corners", () => {
    const [lng, lat] = lotCentre(lot(1, rect(-10, -10, 10, 10)));
    expect(lng).toBeCloseTo(ORIGIN[0], 7);
    expect(lat).toBeCloseTo(ORIGIN[1], 7);
  });
});

describe("lotCorners (AC2: polygon → plot corners)", () => {
  it("drops the repeated closing point", () => {
    const corners = lotCorners(lot(1, rect(0, 0, 40, 30)));
    expect(corners).toHaveLength(4);
    expect(plotArea(corners ?? []).m2).toBeCloseTo(1200, 0);
  });

  it("drops corners that sit on a straight edge and near-duplicates", () => {
    const corners = lotCorners(
      lot(1, [
        [0, 0],
        [20, 0.05],
        [40, 0],
        [40, 0.2],
        [40, 30],
        [0, 30],
      ]),
    );
    expect(corners).toHaveLength(4);
  });

  it("keeps a real triangle as three corners (no parallelogram)", () => {
    const corners = lotCorners(
      lot(1, [
        [0, 0],
        [40, 0],
        [0, 30],
      ]),
    );
    expect(corners).toHaveLength(3);
    expect(plotArea(corners ?? []).m2).toBeCloseTo(600, 0);
  });

  it(`simplifies a very detailed outline to at most ${String(MAX_CORNERS)} valid corners`, () => {
    const circle = Array.from({ length: 400 }, (_, i): Vec2 => {
      const a = (i / 400) * 2 * Math.PI;
      return [80 * Math.cos(a), 80 * Math.sin(a)];
    });
    const corners = lotCorners(lot(1, circle)) ?? [];
    expect(corners.length).toBeGreaterThanOrEqual(3);
    expect(corners.length).toBeLessThanOrEqual(MAX_CORNERS);
    expect(validatePlot(corners)).toEqual([]);
    expect(plotArea(corners).m2).toBeGreaterThan(0.95 * Math.PI * 80 * 80);
  });

  it("gives null for an outline that cannot be a plot (crossing edges)", () => {
    const bowtie = lot(1, [
      [0, 0],
      [40, 40],
      [40, 0],
      [0, 40],
    ]);
    expect(lotCorners(bowtie)).toBeNull();
  });
});

describe("loadVacantLots", () => {
  const good = fc([lot(1, rect(0, 0, 10, 10))]);
  const answer = (body: unknown, ok = true) =>
    vi.fn<typeof fetch>(() =>
      Promise.resolve(new Response(JSON.stringify(body), { status: ok ? 200 : 404 })),
    );

  it("loads and checks the committed file", async () => {
    const fetchFn = answer(good);
    const r = await loadVacantLots({ fetchFn, base: "/data/" });
    expect(fetchFn).toHaveBeenCalledWith("/data/vacant-lots.geojson", expect.anything());
    expect(r).toEqual({ status: "ok", lots: good });
  });

  it("is unavailable, never a crash, on a missing file or an unexpected field", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await loadVacantLots({ fetchFn: answer({}, false), base: "/" })).status).toBe(
      "unavailable",
    );
    const withOwner = fc([lot(1, rect(0, 0, 10, 10))]);
    (withOwner.features[0]?.properties as Record<string, unknown>)["owner"] = "x";
    expect((await loadVacantLots({ fetchFn: answer(withOwner), base: "/" })).status).toBe(
      "unavailable",
    );
  });
});
