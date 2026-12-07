// PK-100 AC4: where the "Rail station within 500 m" answer came from, always said out loud.
import { describe, expect, it } from "vitest";
import { PRESETS } from "../state/presets.ts";
import type { ZoneDetection } from "../state/store.ts";
import { presetStation, stationProvenance } from "./stationProvenance.ts";

const known: ZoneDetection = { status: "known", code: "พ.5" };
const base = {
  presetId: null,
  stationByUser: false,
  station: "known" as const,
  zone: known,
  corners: 4,
};

describe("stationProvenance (PK-100 AC4)", () => {
  it("the example's answer is the station map's, naming the station", () => {
    expect(stationProvenance({ ...base, presetId: "ratchadamri", station: null })).toEqual({
      kind: "auto",
      text: "Auto-detected from BMA 500 m station map (BTS Chit Lom)",
    });
  });

  it("every example with a station note names its station", () => {
    for (const p of PRESETS.filter((p) => p.stationNote)) {
      expect(presetStation(p.id), p.id).not.toBeNull();
    }
  });

  it("a drawn plot whose station check ran is auto-detected", () => {
    expect(stationProvenance(base)).toEqual({
      kind: "auto",
      text: "Auto-detected from BMA 500 m station map",
    });
    // The zone read can fail on its own; the station check still answered.
    expect(stationProvenance({ ...base, zone: { status: "unavailable" } }).kind).toBe("auto");
  });

  it("a failed station check is an estimate, even when the zone was read (Stage 9 review)", () => {
    expect(stationProvenance({ ...base, station: "failed" })).toEqual({
      kind: "estimate",
      text: "Estimate (station check failed — verify on map)",
    });
  });

  it("outside the BMA plan the station map cannot answer: an estimate", () => {
    expect(stationProvenance({ ...base, zone: { status: "outside" } })).toEqual({
      kind: "estimate",
      text: "Estimate (outside the BMA station map — verify on map)",
    });
  });

  it("an unavailable station map is an estimate to verify", () => {
    expect(stationProvenance({ ...base, station: null, zone: { status: "unavailable" } })).toEqual({
      kind: "estimate",
      text: "Estimate (station map unavailable — verify on map)",
    });
  });

  it("a station check not run for this plot yet, or no plot yet, is an estimate too", () => {
    for (const zone of [known, { status: "reading" } as const]) {
      expect(stationProvenance({ ...base, station: null, zone })).toEqual({
        kind: "estimate",
        text: "Estimate (station map not read yet — verify on map)",
      });
    }
    expect(stationProvenance({ ...base, corners: 0 }).kind).toBe("estimate");
  });

  it("the user's own answer wins over every other source", () => {
    for (const station of ["known", "failed", null] as const) {
      expect(stationProvenance({ ...base, station, stationByUser: true })).toEqual({
        kind: "user",
        text: "Set by you",
      });
    }
    expect(stationProvenance({ ...base, presetId: "ratchadamri", stationByUser: true }).kind).toBe(
      "user",
    );
  });
});
