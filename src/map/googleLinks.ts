// "Open in Google Maps ↗" and "Street View ↗" (PK-65 AC2): Google Maps URLs, opened in a new tab.
// No key, no charge, and nothing from Google is drawn inside our map (MAP_VIEWS_RESEARCH §3, §6.1).
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";

const MAPS = "https://www.google.com/maps/@?api=1";

/** Google wants "lat,lng"; 6 decimals is about 0.1 m. */
const latLng = ([lng, lat]: LngLat) => `${lat.toFixed(6)},${lng.toFixed(6)}`;

/** Google's satellite map at the plot, close in (its own 3D is one click away there). */
export function googleMapsUrl(center: LngLat): string {
  return `${MAPS}&map_action=map&center=${latLng(center)}&zoom=19&basemap=satellite`;
}

export interface StreetViewSpot {
  viewpoint: LngLat;
  /** Compass degrees, 0 = north, clockwise, in [0, 360). */
  heading: number;
}

/** A Street View panorama near the viewpoint (Google picks the closest), facing `heading`. */
export function streetViewUrl({ viewpoint, heading }: StreetViewSpot): string {
  return `${MAPS}&map_action=pano&viewpoint=${latLng(viewpoint)}&heading=${String(heading)}&pitch=0&fov=90`;
}

/**
 * Where to stand to see the plot from its road: the middle of the road in front of the frontage
 * edge, looking square into the plot. `plot` is counter-clockwise in metres about `origin` (as in
 * the evaluation). An edge that is not on the plot falls back to its centre, facing north.
 */
export function streetViewSpot(
  origin: LngLat,
  plot: readonly Vec2[],
  frontageEdge: number,
  roadWidthM: number,
): StreetViewSpot {
  const a = plot[frontageEdge];
  const b = plot[(frontageEdge + 1) % plot.length];
  const len = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
  if (!a || !b || len === 0) {
    const n = plot.length || 1;
    const cx = plot.reduce((s, p) => s + p[0], 0) / n;
    const cy = plot.reduce((s, p) => s + p[1], 0) / n;
    return { viewpoint: toLngLat(origin, [cx, cy]), heading: 0 };
  }
  // Counter-clockwise ring: the inward normal is the edge direction turned left.
  const nx = -(b[1] - a[1]) / len;
  const ny = (b[0] - a[0]) / len;
  const half = roadWidthM / 2;
  const mx = (a[0] + b[0]) / 2 - nx * half;
  const my = (a[1] + b[1]) / 2 - ny * half;
  const deg = Math.round((Math.atan2(nx, ny) * 180) / Math.PI);
  return { viewpoint: toLngLat(origin, [mx, my]), heading: ((deg % 360) + 360) % 360 };
}
