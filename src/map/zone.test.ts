import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Map as MapLibreMap } from "maplibre-gl";
import {
  clampToZone,
  syncZoneIntro,
  syncZoneOutline,
  ZONE_BBOX,
  ZONE_DIM_LAYER,
  ZONE_DIM_MASK,
  ZONE_INTRO_BOTTOM_LAYER,
  ZONE_OUTLINE,
  ZONE_OUTLINE_LAYER,
  ZONE_TINT_LAYER,
  zoneIntroPlacement,
  zoneLimits,
} from "./zone.ts";
import { ZONE_INTRO_FULL_ZOOM, ZONE_INTRO_GONE_ZOOM, zoneIntroOpacity } from "./zoneIntro.ts";

// PK-61 (spec 002 §S7): the พ.5 outline, the zoom-out and pan limits, and the framing.

const mercX = (lng: number) => (lng + 180) / 360;
const mercY = (lat: number) =>
  (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;

describe("ZONE_OUTLINE", () => {
  it("AC1: holds exactly the 7 พ.5 polygons of the committed zone map", () => {
    const all = JSON.parse(readFileSync("public/data/zones-2556.geojson", "utf8")) as {
      features: { properties: { code: string } }[];
    };
    const p5 = all.features.filter((f) => f.properties.code === "พ.5");
    expect(p5).toHaveLength(7);
    expect(ZONE_OUTLINE.features).toEqual(p5);
  });

  it("AC2: its bounding box is the spec's 100.5126–100.5651 E, 13.7163–13.7575 N", () => {
    const [w, s, e, n] = ZONE_BBOX;
    expect(w).toBeCloseTo(100.5126, 4);
    expect(s).toBeCloseTo(13.7163, 4);
    expect(e).toBeCloseTo(100.5651, 4);
    expect(n).toBeCloseTo(13.7575, 4);
  });
});

describe("zoneLimits", () => {
  const [w, s, e, n] = ZONE_BBOX;
  const zoneW = mercX(e) - mercX(w);
  const zoneH = mercY(s) - mercY(n);

  for (const [width, height] of [
    [1440, 900],
    [375, 640],
    [1024, 300],
  ] as const) {
    describe(`${String(width)}×${String(height)} viewport`, () => {
      const limits = zoneLimits(width, height);
      if (!limits) throw new Error("expected limits");
      const [[bw, bs], [be, bn]] = limits.maxBounds;
      const bx0 = mercX(bw);
      const bx1 = mercX(be);
      const by0 = mercY(bn);
      const by1 = mercY(bs);

      it("AC2: maxBounds holds the zone plus at least 20 % of its size on every side", () => {
        expect(mercX(w) - bx0).toBeGreaterThanOrEqual(0.2 * zoneW - 1e-12);
        expect(bx1 - mercX(e)).toBeGreaterThanOrEqual(0.2 * zoneW - 1e-12);
        expect(mercY(n) - by0).toBeGreaterThanOrEqual(0.2 * zoneH - 1e-12);
        expect(by1 - mercY(s)).toBeGreaterThanOrEqual(0.2 * zoneH - 1e-12);
      });

      it("AC2: maxBounds has the viewport's shape, so at minZoom it fills the screen", () => {
        expect((bx1 - bx0) / (by1 - by0)).toBeCloseTo(width / height, 6);
        // MapLibre's world is 512 px wide at zoom 0.
        expect((bx1 - bx0) * 512 * 2 ** limits.minZoom).toBeCloseTo(width, 3);
      });

      it("AC2: the whole zone fits the viewport at minZoom", () => {
        const scale = 512 * 2 ** limits.minZoom;
        expect(zoneW * scale).toBeLessThan(width);
        expect(zoneH * scale).toBeLessThan(height);
      });

      it("AC2: the bounds stay centred on the zone", () => {
        expect((bx0 + bx1) / 2).toBeCloseTo((mercX(w) + mercX(e)) / 2, 9);
        expect((by0 + by1) / 2).toBeCloseTo((mercY(n) + mercY(s)) / 2, 9);
      });
    });
  }

  it("returns null for a container with no size yet (hidden, not laid out)", () => {
    expect(zoneLimits(0, 600)).toBeNull();
    expect(zoneLimits(800, 0)).toBeNull();
  });
});

describe("clampToZone", () => {
  const [w, s, e, n] = ZONE_BBOX;

  it("AC2: leaves a camera centre inside the zone's box alone", () => {
    expect(clampToZone([100.54, 13.74])).toEqual([100.54, 13.74]);
  });

  it("AC2: pulls a centre outside the box back to its nearest edge, so the zone stays on screen", () => {
    expect(clampToZone([100.4, 13.8])).toEqual([w, n]);
    expect(clampToZone([100.7, 13.6])).toEqual([e, s]);
    expect(clampToZone([100.54, 13.9])).toEqual([100.54, n]);
  });
});

describe("syncZoneOutline", () => {
  function fakeMap() {
    const sources = new Map<string, unknown>();
    const layers: { id: string; beforeId: string | undefined; spec: unknown }[] = [];
    const map = {
      getSource: vi.fn((id: string) => sources.get(id)),
      addSource: vi.fn((id: string, spec: unknown) => {
        sources.set(id, spec);
      }),
      getLayer: vi.fn((id: string) => layers.find((l) => l.id === id)),
      addLayer: vi.fn((spec: { id: string }, beforeId?: string) => {
        layers.push({ id: spec.id, beforeId, spec });
      }),
    };
    return { map, layers, asMap: map as unknown as MapLibreMap };
  }

  it("AC1: adds one outline line layer under the envelope layer", () => {
    const { map, layers, asMap } = fakeMap();
    syncZoneOutline(asMap, "envelope");
    expect(map.addSource).toHaveBeenCalledTimes(1);
    expect(map.addSource.mock.calls[0]?.[1]).toMatchObject({ type: "geojson", data: ZONE_OUTLINE });
    expect(layers).toHaveLength(1);
    expect(layers[0]?.beforeId).toBe("envelope");
    expect(layers[0]?.spec).toMatchObject({ type: "line" });
  });

  it("is safe to call again (every style load): nothing is added twice", () => {
    const { map, asMap } = fakeMap();
    syncZoneOutline(asMap, "envelope");
    syncZoneOutline(asMap, "envelope");
    expect(map.addSource).toHaveBeenCalledTimes(1);
    expect(map.addLayer).toHaveBeenCalledTimes(1);
  });
});

// PK-63 (spec 002 §S9): zoomed out, the zone is tinted, the rest of the city dimmed, and a large
// label names it; zooming in fades them out, leaving only the outline.

/** Shoelace area of a [lng, lat] ring: > 0 is counter-clockwise. */
const signedArea = (ring: [number, number][]) => {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x0 = 0, y0 = 0] = ring[i] ?? [];
    const [x1 = 0, y1 = 0] = ring[i + 1] ?? [];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
};

describe("zoneIntroOpacity", () => {
  it("AC1: is fully on at zoom 14 and below", () => {
    expect(zoneIntroOpacity(ZONE_INTRO_FULL_ZOOM)).toBe(1);
    expect(ZONE_INTRO_FULL_ZOOM).toBe(14);
    expect(zoneIntroOpacity(12.5)).toBe(1);
  });

  it("AC2: fades smoothly (linearly, no step) to nothing one zoom level further in", () => {
    expect(zoneIntroOpacity(14.25)).toBeCloseTo(0.75, 9);
    expect(zoneIntroOpacity(14.5)).toBeCloseTo(0.5, 9);
    expect(zoneIntroOpacity(14.9)).toBeCloseTo(0.1, 9);
    expect(zoneIntroOpacity(ZONE_INTRO_GONE_ZOOM)).toBe(0);
    expect(zoneIntroOpacity(18)).toBe(0);
  });
});

describe("ZONE_DIM_MASK", () => {
  const [mask] = ZONE_DIM_MASK.features;
  if (!mask) throw new Error("expected one mask feature");
  const [outer, ...holes] = mask.geometry.coordinates;
  if (!outer) throw new Error("expected an outer ring");

  it("AC1: covers the whole map outside the zone (world-sized outer ring, counter-clockwise)", () => {
    const lngs = outer.map(([lng]) => lng);
    const lats = outer.map(([, lat]) => lat);
    expect(Math.min(...lngs)).toBe(-180);
    expect(Math.max(...lngs)).toBe(180);
    expect(Math.min(...lats)).toBeLessThanOrEqual(-85);
    expect(Math.max(...lats)).toBeGreaterThanOrEqual(85);
    expect(signedArea(outer)).toBeGreaterThan(0);
  });

  it("AC1: has one hole per พ.5 polygon, wound clockwise, so the zone itself is not dimmed", () => {
    expect(holes).toHaveLength(ZONE_OUTLINE.features.length);
    ZONE_OUTLINE.features.forEach((f, i) => {
      const hole = holes[i];
      if (!hole) throw new Error("missing hole");
      expect(signedArea(hole)).toBeLessThan(0);
      expect([...hole].sort()).toEqual([...(f.geometry.coordinates[0] ?? [])].sort());
    });
  });
});

describe("syncZoneIntro", () => {
  function fakeMap() {
    const sources = new Map<string, unknown>();
    const layers: { id: string; beforeId: string | undefined; spec: LayerSpec }[] = [];
    const map = {
      getSource: vi.fn((id: string) => sources.get(id)),
      addSource: vi.fn((id: string, spec: unknown) => {
        sources.set(id, spec);
      }),
      getLayer: vi.fn((id: string) => layers.find((l) => l.id === id)),
      addLayer: vi.fn((spec: LayerSpec, beforeId?: string) => {
        layers.push({ id: spec.id, beforeId, spec });
      }),
    };
    return { map, layers, asMap: map as unknown as MapLibreMap };
  }
  interface LayerSpec {
    id: string;
    type: string;
    source: string;
    paint: Record<string, unknown>;
  }

  it("AC1: adds a dim fill outside the zone and a tint fill inside it, both under the outline", () => {
    const { layers, map, asMap } = fakeMap();
    syncZoneOutline(asMap, "envelope");
    syncZoneIntro(asMap, ZONE_OUTLINE_LAYER);
    const intro = layers.filter((l) => l.id !== ZONE_OUTLINE_LAYER);
    expect(intro.map((l) => l.spec.type)).toEqual(["fill", "fill"]);
    for (const l of intro) expect(l.beforeId).toBe(ZONE_OUTLINE_LAYER);
    const dim = intro.find((l) => l.id === ZONE_DIM_LAYER);
    const tint = intro.find((l) => l.id === ZONE_TINT_LAYER);
    expect(map.addSource.mock.calls.find(([id]) => id === dim?.spec.source)?.[1]).toMatchObject({
      data: ZONE_DIM_MASK,
    });
    expect(map.addSource.mock.calls.find(([id]) => id === tint?.spec.source)?.[1]).toMatchObject({
      data: ZONE_OUTLINE,
    });
  });

  it("AC2: both fills fade out with zoom between 14 and 15 (a zoom expression, not a step)", () => {
    const { layers, asMap } = fakeMap();
    syncZoneIntro(asMap, undefined);
    for (const l of layers) {
      const op = l.spec.paint["fill-opacity"] as unknown[];
      expect(op.slice(0, 3)).toEqual(["interpolate", ["linear"], ["zoom"]]);
      expect(op[3]).toBe(ZONE_INTRO_FULL_ZOOM);
      expect(op[4]).toBeGreaterThan(0);
      expect(op.slice(5)).toEqual([ZONE_INTRO_GONE_ZOOM, 0]);
    }
  });

  it("is safe to call again (every style load): nothing is added twice", () => {
    const { map, asMap } = fakeMap();
    syncZoneIntro(asMap, undefined);
    syncZoneIntro(asMap, undefined);
    expect(map.addSource).toHaveBeenCalledTimes(2);
    expect(map.addLayer).toHaveBeenCalledTimes(2);
  });
});

describe("zoneIntroPlacement", () => {
  const city = ["site-roads", "site-footprints", "site-buildings"];

  it("AC1: the city added before ZONE_INTRO_BOTTOM_LAYER lies under both fills", () => {
    const layers: string[] = ["basemap", "envelope"];
    const insert = (id: string, beforeId?: string) => {
      const at = beforeId ? layers.indexOf(beforeId) : -1;
      layers.splice(at < 0 ? layers.length : at, 0, id);
    };
    const map = {
      getSource: () => undefined,
      addSource: () => undefined,
      getLayer: (id: string) => (layers.includes(id) ? {} : undefined),
      addLayer: (spec: { id: string }, beforeId?: string) => {
        insert(spec.id, beforeId);
      },
    };
    const asMap = map as unknown as MapLibreMap;
    // The style.load order in maplibre.ts: envelope, outline, intro, then the city.
    syncZoneOutline(asMap, "envelope");
    syncZoneIntro(asMap, ZONE_OUTLINE_LAYER);
    for (const id of city) insert(id, ZONE_INTRO_BOTTOM_LAYER);
    expect(zoneIntroPlacement(layers, city)).toBe("over-city");
  });

  it("reports a city drawn over the fills, and fills not there yet", () => {
    const fills = [ZONE_DIM_LAYER, ZONE_TINT_LAYER];
    expect(zoneIntroPlacement(["basemap", ...fills, ...city, ZONE_OUTLINE_LAYER], city)).toBe(
      "under-city",
    );
    expect(zoneIntroPlacement(["basemap", ...city, ZONE_OUTLINE_LAYER, ...fills], city)).toBe(
      "under-city",
    );
    expect(zoneIntroPlacement(["basemap", ...city, ...fills, ZONE_OUTLINE_LAYER], city)).toBe(
      "over-city",
    );
    expect(zoneIntroPlacement(["basemap", ...city, ZONE_OUTLINE_LAYER], city)).toBe("none");
  });
});
