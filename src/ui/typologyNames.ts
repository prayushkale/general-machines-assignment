import type { TypologyId } from "../domain/index.ts";

/** DESIGN §7.5 card names. */
export const TYPOLOGY_NAMES: Record<TypologyId, { letter: string; name: string }> = {
  slab: { letter: "A", name: "Slab" },
  "podium-tower": { letter: "B", name: "Podium + tower" },
  stepped: { letter: "C", name: "Stepped terraces" },
};
