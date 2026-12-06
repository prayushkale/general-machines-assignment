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
  aboveCard = false,
}: {
  stageMap: StageMap;
  /** The "No plot yet" card holds the centre: sit above it instead. */
  aboveCard?: boolean;
}) {
  const [opacity, setOpacity] = useState(1);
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
      data-above-card={aboveCard || undefined}
      style={{ opacity }}
      aria-hidden={opacity === 0 || undefined}
    >
      <span className={styles["zoneName"]}>{ZONE_NAME}</span>
      <span className={styles["zoneSep"]}> · </span>
      <span className={styles["zonePlace"]}>{ZONE_PLACE}</span>
    </p>
  );
}
