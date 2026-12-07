// "Google Maps" and "Street View" (PK-65 AC2, PK-105): the plot in Google's satellite map and in
// Street View from its road. With no VITE_GOOGLE_MAPS_KEY they are new-tab links (no key, nothing
// from Google on our page). With a key they open MapPreviewCard: the same two views, embedded by
// Google's Maps Embed API in a floating card on the stage, beside our map and never inside it.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LngLat, Vec2 } from "../domain/index.ts";
import {
  embedStreetViewUrl,
  embedViewUrl,
  googleMapsUrl,
  streetViewSpot,
  streetViewUrl,
} from "../map/googleLinks.ts";
import { Segmented } from "./craft/primitives.tsx";
import styles from "./Stage.module.css";

export type PreviewTab = "satellite" | "street";

interface Place {
  /** The local frame's origin (the plot's corner centroid). */
  origin: LngLat;
  /** The plot, counter-clockwise, in metres about `origin`. */
  plot: readonly Vec2[];
  frontageEdge: number;
  roadWidthM: number;
}

interface Props extends Place {
  /** The Maps Embed API key, or null: then these are plain new-tab links. */
  apiKey: string | null;
  /** Which tab the preview card is open on, or null when it is closed. */
  preview: PreviewTab | null;
  /** Open the card on `tab`, or close it (null) when that tab is already showing. */
  onPreview: (tab: PreviewTab | null) => void;
}

const PREVIEW_ID = "map-preview";
/** The launcher for a tab, so focus can go back to it when the card is dismissed. */
const launcherId = (tab: PreviewTab) => `map-preview-open-${tab}`;

/** Something sits over the stage (a modal drawer, the tablet rail sheet): Escape is its key. */
function coveredByOverlay(): boolean {
  return document.querySelector('[aria-modal="true"], [data-rail-scrim]') !== null;
}

/** Where each view looks: the plot's centre from above, and its frontage from the road. */
function usePlace({ origin, plot, frontageEdge, roadWidthM }: Place) {
  return useMemo(
    () => ({ center: origin, spot: streetViewSpot(origin, plot, frontageEdge, roadWidthM) }),
    [origin, plot, frontageEdge, roadWidthM],
  );
}

export function MapLinks({ apiKey, preview, onPreview, ...place }: Props) {
  const { center, spot } = usePlace(place);
  if (apiKey) {
    // Disclosure buttons: each shows (or hides) the card on its own tab.
    const open = (tab: PreviewTab, label: string) => (
      <button
        type="button"
        id={launcherId(tab)}
        aria-label={`${label} preview`}
        aria-expanded={preview === tab}
        aria-controls={preview === tab ? PREVIEW_ID : undefined}
        onClick={() => {
          onPreview(preview === tab ? null : tab);
        }}
      >
        {label}
      </button>
    );
    return (
      <nav className={styles["mapLinks"]} aria-label="Google Maps preview">
        {open("satellite", "Google Maps")}
        {open("street", "Street View")}
      </nav>
    );
  }
  return (
    <nav className={styles["mapLinks"]} aria-label="Open elsewhere">
      {/* Short on screen; the names say where each goes and that it opens a new tab. */}
      <a
        href={googleMapsUrl(center)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Open in Google Maps (opens in a new tab)"
      >
        Google Maps <span aria-hidden="true">↗</span>
      </a>
      <a
        href={streetViewUrl(spot)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Street View (opens in a new tab)"
      >
        Street View <span aria-hidden="true">↗</span>
      </a>
    </nav>
  );
}

interface CardProps extends Place {
  apiKey: string;
  tab: PreviewTab;
  onTab: (tab: PreviewTab) => void;
  onClose: () => void;
}

/**
 * The floating preview (AC1, AC2): Satellite | Street View, compact ↔ expanded, a keyless pop-out
 * link, and × / Escape. It follows the plot: a new origin or frontage is a new iframe src.
 */
export function MapPreviewCard({ apiKey, tab, onTab, onClose, ...place }: CardProps) {
  const { center, spot } = usePlace(place);
  const [expanded, setExpanded] = useState(false);
  const card = useRef<HTMLElement>(null);

  // Focus moves into the card when it opens, and back to the launcher of the tab showing when it
  // is dismissed (by id: Safari does not focus a clicked button, so "what had focus" is unreliable).
  useEffect(() => {
    card.current?.focus();
  }, []);
  const dismiss = useCallback(() => {
    onClose();
    document.getElementById(launcherId(tab))?.focus();
  }, [onClose, tab]);

  // Escape closes it, unless an inner control already used the key or an overlay (a modal drawer,
  // the tablet rail sheet) is on top: then Escape is that overlay's. Keys pressed inside Google's
  // iframe never reach this page; × still closes the card then.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || coveredByOverlay()) return;
      e.preventDefault();
      dismiss();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [dismiss]);

  const street = tab === "street";
  const src = street ? embedStreetViewUrl(apiKey, spot) : embedViewUrl(apiKey, center);
  const popOut = street ? streetViewUrl(spot) : googleMapsUrl(center);
  return (
    <section
      ref={card}
      id={PREVIEW_ID}
      className={styles["mapPreview"]}
      aria-label="Map preview"
      data-size={expanded ? "expanded" : "compact"}
      tabIndex={-1}
    >
      <div className={styles["mapPreviewBar"]}>
        <Segmented
          label="Preview view"
          value={tab}
          options={[
            { value: "satellite", label: "Satellite" },
            { value: "street", label: "Street View" },
          ]}
          onChange={onTab}
        />
        <button
          type="button"
          className={styles["mapPreviewIcon"]}
          aria-label={expanded ? "Shrink preview" : "Expand preview"}
          onClick={() => {
            setExpanded((x) => !x);
          }}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path
              d={
                expanded
                  ? "M3 13l4-4m0 0H4m3 0v3M13 3L9 7m0 0h3M9 7V4"
                  : "M3 13l4-4M3 13h4m-4 0V9M13 3L9 7m4-4H9m4 0v4"
              }
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          type="button"
          className={styles["mapPreviewIcon"]}
          aria-label="Close map preview"
          onClick={dismiss}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <iframe
        className={styles["mapPreviewFrame"]}
        src={src}
        title={
          street
            ? "Street View of the plot (Google Maps)"
            : "Satellite map of the plot (Google Maps)"
        }
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      <a
        className={styles["mapPreviewOut"]}
        href={popOut}
        target="_blank"
        rel="noopener noreferrer"
      >
        Open in new tab <span aria-hidden="true">↗</span>
      </a>
    </section>
  );
}
