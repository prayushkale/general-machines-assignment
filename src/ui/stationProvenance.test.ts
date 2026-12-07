// PK-100 AC4: where the "Rail station within 500 m" answer came from, always said out loud.
import { describe, expect, it } from "vitest";
import type { ZoneDetection } from "../state/store.ts";
import { stationProvenance } from "./stationProvenance.ts";

const known: ZoneDetection = { status: "known", code: "พ.5" };
const base = { presetId: null, stationByUser: false, zone: known, corners: 4 };

describe("stationProvenance (PK-100 AC4)", () => {
  it("the example's answer is the station map's, naming the station", () => {
    expect(stationProvenance({ ...base, presetId: "ratchadamri" })).toEqual({
      kind: "auto",
      text: "Auto-detected from BMA 500 m station map (BTS Chit Lom)",
    });
  });

  it("a drawn plot whose zone and stations were read is auto-detected", () => {
    expect(stationProvenance(base).kind).toBe("auto");
    expect(stationProvenance(base).text).toBe("Auto-detected from BMA 500 m station map");
    expect(stationProvenance({ ...base, zone: { status: "outside" } }).kind).toBe("auto");
  });

  it("an unavailable station map is an estimate to verify", () => {
    expect(stationProvenance({ ...base, zone: { status: "unavailable" } })).toEqual({
      kind: "estimate",
      text: "Estimate (station map unavailable — verify on map)",
    });
  });

  it("a station map not read yet, or no plot yet, is an estimate too", () => {
    expect(stationProvenance({ ...base, zone: { status: "reading" } })).toEqual({
      kind: "estimate",
      text: "Estimate (station map not read yet — verify on map)",
    });
    expect(stationProvenance({ ...base, corners: 0 }).kind).toBe("estimate");
  });

  it("the user's own answer wins over every other source", () => {
    for (const zone of [known, { status: "unavailable" } as const]) {
      expect(stationProvenance({ ...base, zone, stationByUser: true })).toEqual({
        kind: "user",
        text: "Set by you",
      });
    }
    expect(stationProvenance({ ...base, presetId: "ratchadamri", stationByUser: true }).kind).toBe(
      "user",
    );
  });
});
