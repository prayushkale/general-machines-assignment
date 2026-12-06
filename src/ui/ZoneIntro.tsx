// The zone intro's label (PK-63, spec 002 §S9): a large label naming the พ.5 zone, centred on the
// stage while the map is zoomed out, fading with the zoom as the map's tint and dimming do
// (`map/zone.ts`). Real text on a white plate, so it reads (AA) on any basemap. It never takes
// pointer events: the map stays draggable through it.
import { useEffect, useState } from "react";
import type { StageMap } from "../map/maplibre.ts";
import { zoneIntroOpacity } from "../map/zoneIntro.ts";
import styles from "./Stage.module.css";

const ZONE_NAME = "พ.5 Commercial";
const ZONE_PLACE = "Central Bangkok (Silom · Sathorn · Ratchaprasong)";
export const ZONE_LABEL = `${ZONE_NAME} · ${ZONE_PLACE}`;

/** Opacity in steps of 1/50: smooth to the eye, without a render on every zoom frame. */
const step = (opacity: number) => Math.round(opacity * 50) / 50;

export function ZoneIntro({
  stageMap,
  atTop = false,
}: {
  stageMap: StageMap;
  /**
   * No confirmed plot yet: the centre belongs to the "No plot yet" card or to the corners being
   * placed, so the label sits towards the top instead.
   */
  atTop?: boolean;
}) {
  // From the map's zoom at once: a restored session opens zoomed in, with no intro to flash.
  const [opacity, setOpacity] = useState(() => step(zoneIntroOpacity(stageMap.camera().zoom)));
  useEffect(
    () =>
      stageMap.onZoom((zoom) => {
        setOpacity(step(zoneIntroOpacity(zoom)));
      }),
    [stageMap],
  );
  return (
    <p
      className={styles["zoneLabel"]}
      data-at-top={atTop || undefined}
      style={{ opacity }}
      aria-hidden={opacity === 0 || undefined}
    >
      <span className={styles["zoneName"]}>{ZONE_NAME}</span>
      <span className={styles["zoneSep"]}> · </span>
      <span className={styles["zonePlace"]}>{ZONE_PLACE}</span>
    </p>
  );
}
