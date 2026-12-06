import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Map as MapLibreMap } from "maplibre-gl";
import { clampToZone, syncZoneOutline, ZONE_BBOX, ZONE_OUTLINE, zoneLimits } from "./zone.ts";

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
