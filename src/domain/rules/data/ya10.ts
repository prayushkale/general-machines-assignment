// Rule data for zone ย.10 (Story 11, PK-47; FR-019: a new zone is a new ZoneRules object).
// Bangkok Comprehensive Plan B.E. 2556 ข้อ 17: FAR 8:1, OSR 4 %, permeable 50 %, use-in-zone road tests.
import type { ZoneRules } from "../types.ts";
import { CITES } from "./citations.ts";

export const YA10: ZoneRules = {
  code: "ย.10",
  name: "Residential (high-density, inner city)",
  far: 8,
  osr: 0.04,
  permeableShareOfOpen: 0.5,
  // Use-in-zone road tests (ข้อ 17 para 2(8)–(10)); condos have no size limit in ย.10.
  useTests: [
    {
      use: "hotel",
      threshold: { rooms: 80 },
      minRoadM: 12,
      stationExempt: true,
      citation: CITES.ya10Hotel,
    },
    {
      use: "retail",
      threshold: { gfaM2: 5_000 },
      minRoadM: 12,
      stationExempt: true,
      citation: CITES.ya10Retail5k,
    },
    {
      use: "retail",
      threshold: { gfaM2: 10_000 },
      minRoadM: 16,
      stationExempt: true,
      citation: CITES.ya10Retail10k,
    },
    {
      use: "office",
      threshold: { gfaM2: 10_000 },
      minRoadM: 12,
      stationExempt: true,
      citation: CITES.ya10Office,
    },
  ],
  farCitations: [CITES.ya10Far],
  osrCitations: [CITES.ya10Osr],
  permeableCitations: [CITES.ya10Permeable],
  citations: [CITES.ya10Zone],
};
