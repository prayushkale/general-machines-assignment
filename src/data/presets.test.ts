// PK-85: a preset's station answer must match the station data that drawn plots use (FR-008).
// The Ratchadamri plot sits inside BTS Chit Lom's 500 m buffer (BMA Comprehensive Plan layer,
// measured from the platform edge per Plan 2556 ข้อ 37), so the example says Yes. That exempts
// the พ.5 use tests (ข้อ 22 para 2): at a 10 m road the hotel is not capped at 80 rooms.
import { readFileSync } from "node:fs";
import * as v from "valibot";
import { describe, expect, it } from "vitest";
import type { Design } from "../domain/index.ts";
import { PRESETS } from "../state/presets.ts";
import { createAppStore, evaluateScenario, scenarioFromPreset } from "../state/store.ts";
import { StationsSchema, type StationCollection } from "./schemas.ts";
import { stationCoversPlot } from "./siteQueries.ts";

const stations: StationCollection = v.parse(
  StationsSchema,
  JSON.parse(
    readFileSync(new URL("../../public/data/stations-500m.geojson", import.meta.url), "utf8"),
  ),
);

const ratchadamri = () => {
  const p = PRESETS.find((x) => x.id === "ratchadamri");
  if (!p) throw new Error("no ratchadamri preset");
  return p;
};

/** The single station whose buffer alone covers the plot. */
function coveringStations(plot: Parameters<typeof stationCoversPlot>[1]): string[] {
  return stations.features
    .filter((f) => stationCoversPlot({ ...stations, features: [f] }, plot))
    .map((f) => f.properties.name);
}

describe("preset station answers (PK-85)", () => {
  it.each(PRESETS.map((p) => [p.id, p] as const))(
    "%s: the stored station answer matches the station data",
    (_id, p) => {
      expect(p.nearStation).toBe(stationCoversPlot(stations, p.plot));
    },
  );

  it("Ratchadamri: inside BTS Chit Lom's 500 m buffer, and the preset names it", () => {
    const p = ratchadamri();
    expect(coveringStations(p.plot)).toContain("สถานีชิดลม");
    expect(p.stationNote).toMatch(/Chit Lom/);
    expect(p.stationNote).toMatch(/ชิดลม/);
  });

  it("loading the Ratchadamri example gives nearStation: true", () => {
    const store = createAppStore((cb) => {
      cb();
    });
    store.getState().setPreset("ratchadamri");
    expect(store.getState().scenario.nearStation).toBe(true);
    expect(scenarioFromPreset(ratchadamri()).nearStation).toBe(true);
  });
});

describe("Ratchadamri at a 10 m road (PK-85 AC3)", () => {
  const at10 = (nearStation: boolean) => {
    const s = { ...scenarioFromPreset(ratchadamri()), roadWidthM: 10, nearStation };
    const r = evaluateScenario(s, { status: "known", code: "พ.5" });
    if (r.status !== "ok") throw new Error(`not evaluated: ${JSON.stringify(r.issues)}`);
    return r;
  };
  const hotelRooms = (designs: readonly Design[]) => Math.max(...designs.map((d) => d.rooms ?? 0));

  it("the station exempts the 80-room hotel test (Plan ข้อ 22 para 2)", () => {
    const near = at10(true);
    expect(hotelRooms(near.designs)).toBeGreaterThan(80);
    for (const d of near.designs) expect(d.note ?? "").not.toMatch(/80 hotel rooms/);
    // Control: without the station, the same road caps the hotel at 80 rooms.
    expect(hotelRooms(at10(false).designs)).toBeLessThanOrEqual(80);
  });

  it("MR 33 still applies its own road rules: ≥ 10 m road, at most 30,000 m² under 18 m", () => {
    const near = at10(true);
    const road = near.limits.find((l) => l.key === "road-frontage");
    expect(road?.permitted).toMatch(/Road ≥ 10 m/);
    expect(road?.note).toMatch(/up to 30,000 m²/);
    for (const d of near.designs) expect(d.totalGfaM2).toBeLessThanOrEqual(30_000 + 1);
  });
});
