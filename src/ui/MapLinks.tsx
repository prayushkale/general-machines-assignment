// "Google Maps ↗" and "Street View ↗" (PK-65 AC2): the plot in Google's own satellite / 3D map and
// in Street View from its road, each in a new tab. No key; nothing from Google is in our map.
import { useMemo } from "react";
import type { LngLat, Vec2 } from "../domain/index.ts";
import { googleMapsUrl, streetViewSpot, streetViewUrl } from "../map/googleLinks.ts";
import styles from "./Stage.module.css";

interface Props {
  /** The local frame's origin (the plot's corner centroid). */
  origin: LngLat;
  /** The plot, counter-clockwise, in metres about `origin`. */
  plot: readonly Vec2[];
  frontageEdge: number;
  roadWidthM: number;
}

export function MapLinks({ origin, plot, frontageEdge, roadWidthM }: Props) {
  const [maps, street] = useMemo(
    () => [
      googleMapsUrl(origin),
      streetViewUrl(streetViewSpot(origin, plot, frontageEdge, roadWidthM)),
    ],
    [origin, plot, frontageEdge, roadWidthM],
  );
  return (
    <nav className={styles["mapLinks"]} aria-label="Open elsewhere">
      <a href={maps} target="_blank" rel="noopener noreferrer">
        Google Maps <span aria-hidden="true">↗</span>
      </a>
      <a href={street} target="_blank" rel="noopener noreferrer">
        Street View <span aria-hidden="true">↗</span>
      </a>
    </nav>
  );
}
