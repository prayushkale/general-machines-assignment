// The zone intro's fade (PK-63, spec 002 §S9), shared by the map fills (`zone.ts`) and the label
// (`ui/ZoneIntro.tsx`). Its own module, free of the zone polygons, so the label can use it
// without pulling them into the first-load bundle.

/** At this zoom and below the intro is fully shown. */
export const ZONE_INTRO_FULL_ZOOM = 14;
/** From this zoom on it is gone. */
export const ZONE_INTRO_GONE_ZOOM = 15;

/** The intro's strength at `zoom`: 1 when zoomed out, 0 when zoomed in, linear in between. */
export function zoneIntroOpacity(zoom: number): number {
  const t = (ZONE_INTRO_GONE_ZOOM - zoom) / (ZONE_INTRO_GONE_ZOOM - ZONE_INTRO_FULL_ZOOM);
  return Math.min(1, Math.max(0, t));
}
