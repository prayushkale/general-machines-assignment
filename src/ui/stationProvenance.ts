// PK-100 AC4: where the "Rail station within 500 m" answer came from. The store does not keep a
// separate "station detected" flag, but the zone and the station buffers come from the same plan
// load (usePlotAnswers.ts), so the zone's read status tells us whether the station map was read.
import { PRESETS } from "../state/presets.ts";
import type { ZoneDetection } from "../state/store.ts";

export interface StationProvenance {
  kind: "auto" | "estimate" | "user";
  text: string;
}

const AUTO = "Auto-detected from BMA 500 m station map";

/** "…buffer of BTS Chit Lom (สถานีชิดลม) in …" → "BTS Chit Lom". */
function presetStation(presetId: string): string | null {
  const note = PRESETS.find((p) => p.id === presetId)?.stationNote ?? "";
  return /buffer of (.+?) \(/.exec(note)?.[1] ?? null;
}

export function stationProvenance({
  presetId,
  stationByUser,
  zone,
  corners,
}: {
  presetId: string | null;
  stationByUser: boolean;
  zone: ZoneDetection;
  /** Corners of the current plot: with none, nothing has been looked up yet. */
  corners: number;
}): StationProvenance {
  if (stationByUser) return { kind: "user", text: "Set by you" };
  if (presetId !== null) {
    const station = presetStation(presetId);
    return { kind: "auto", text: station ? `${AUTO} (${station})` : AUTO };
  }
  if (corners > 0 && (zone.status === "known" || zone.status === "outside")) {
    return { kind: "auto", text: AUTO };
  }
  if (zone.status === "unavailable") {
    return { kind: "estimate", text: "Estimate (station map unavailable — verify on map)" };
  }
  return { kind: "estimate", text: "Estimate (station map not read yet — verify on map)" };
}
