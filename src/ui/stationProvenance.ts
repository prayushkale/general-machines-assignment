// PK-100 AC4: where the "Rail station within 500 m" answer came from. The station check runs on
// its own (usePlotAnswers.ts) and can fail while the zone read works, so the label goes by the
// station check's own result for this plot, never by the zone's (Stage 9 review).
import { PRESETS } from "../state/presets.ts";
import type { ZoneDetection } from "../state/store.ts";

export interface StationProvenance {
  kind: "auto" | "estimate" | "user";
  text: string;
}

/** How the station check went for the current plot; null = not run for it (yet). */
export type StationRead = "known" | "failed" | null;

const AUTO = "Auto-detected from BMA 500 m station map";

/** "…buffer of BTS Chit Lom (สถานีชิดลม) in …" → "BTS Chit Lom". */
export function presetStation(presetId: string): string | null {
  const note = PRESETS.find((p) => p.id === presetId)?.stationNote ?? "";
  return /buffer of (.+?) \(/.exec(note)?.[1] ?? null;
}

export function stationProvenance({
  presetId,
  stationByUser,
  station,
  zone,
  corners,
}: {
  presetId: string | null;
  stationByUser: boolean;
  /** The station check's own result for this plot. */
  station: StationRead;
  zone: ZoneDetection;
  /** Corners of the current plot: with none, nothing has been looked up yet. */
  corners: number;
}): StationProvenance {
  if (stationByUser) return { kind: "user", text: "Set by you" };
  if (presetId !== null) {
    const name = presetStation(presetId);
    return { kind: "auto", text: name ? `${AUTO} (${name})` : AUTO };
  }
  if (corners > 0 && station === "failed") {
    return { kind: "estimate", text: "Estimate (station check failed — verify on map)" };
  }
  if (corners > 0 && station === "known") {
    // Outside the BMA plan the station map has no buffers: "No" there is not a finding.
    if (zone.status === "outside") {
      return { kind: "estimate", text: "Estimate (outside the BMA station map — verify on map)" };
    }
    return { kind: "auto", text: AUTO };
  }
  if (zone.status === "unavailable") {
    return { kind: "estimate", text: "Estimate (station map unavailable — verify on map)" };
  }
  return { kind: "estimate", text: "Estimate (station map not read yet — verify on map)" };
}
