// PK-106 (spec 004 §S7): the Empty-Lots Review panel, shown on the stage only with
// `?review-lots=1` (AC1). One OSM lot at a time: the stage flies to it on Satellite (`onLot`), and
// Google's satellite map / Street View of it sits right here beside the controls (AC2; new-tab
// links without a Maps key). Free (Y) / Not free (N) / Skip (S) / Undo (Backspace, ←), counts,
// a quick filter, saved at once in localStorage (AC3), and the export of the Free lots (AC4).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import { lotCentre, lotKindLabel, type VacantLot } from "../data/vacantLots.ts";
import {
  embedStreetViewUrl,
  embedViewUrl,
  googleMapsUrl,
  streetViewUrl,
} from "../map/googleLinks.ts";
import { Segmented } from "./craft/primitives.tsx";
import type { LotFinder } from "./lotFinder.ts";
import styles from "./LotReview.module.css";
import {
  currentLot,
  decide,
  exportVerified,
  loadReview,
  lotKey,
  reviewCounts,
  saveReview,
  setFilter,
  undo,
  type Decision,
  type ReviewData,
  type ReviewFilter,
} from "./lotReview.ts";

type PreviewTab = "satellite" | "street";

const FILTERS: readonly { value: ReviewFilter; label: string }[] = [
  { value: "unreviewed", label: "Unreviewed" },
  { value: "free", label: "Free" },
  { value: "not-free", label: "Not free" },
  { value: "all", label: "All" },
];

const DECISION_NAMES: Record<Decision, string> = {
  free: "Free",
  "not-free": "Not free",
  skip: "Skipped",
};

/** Saves `text` as a file through the browser's download. */
function downloadFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: "application/geo+json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}

/** A key typed into a field, held down (auto-repeat would decide or undo a run of lots), pressed
 * with a modifier, or under a modal drawer or the tablet rail sheet, is not a decision. */
function ignoredKey(e: KeyboardEvent): boolean {
  if (e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return true;
  const t = e.target;
  if (
    t instanceof HTMLElement &&
    (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
  )
    return true;
  return document.querySelector('[aria-modal="true"], [data-rail-scrim]') !== null;
}

const KEYS: Record<string, Decision | "undo"> = {
  y: "free",
  n: "not-free",
  s: "skip",
  backspace: "undo",
  arrowleft: "undo",
};

export function LotReview({
  finder,
  apiKey,
  storage,
  onLot,
  download = downloadFile,
  now = () => new Date(),
}: {
  finder: LotFinder;
  /** The Maps Embed API key, or null: then the preview is two new-tab links. */
  apiKey: string | null;
  /** Where decisions are saved (localStorage); null when the browser has none. */
  storage: Storage | null;
  /** The lot on show changed (null: none), so the stage can fly to it. */
  onLot: (lot: VacantLot | null) => void;
  download?: (name: string, text: string) => void;
  now?: () => Date;
}) {
  const load = useStore(finder, (s) => s.load);
  const lots = useStore(finder, (s) => s.lots);
  useEffect(() => {
    void finder.getState().ensureLoaded();
  }, [finder]);
  const keys = useMemo(() => lots?.features.map(lotKey) ?? [], [lots]);
  const heading = useRef<HTMLHeadingElement>(null);

  const [data, setData] = useState<ReviewData>(() => loadReview(storage));
  // Said in the panel when decisions cannot be kept (no storage, or it is full or blocked).
  const [saved, setSaved] = useState(() => storage !== null);
  // AC3: every change is saved at once.
  const update = useCallback(
    (next: ReviewData) => {
      if (next === data) return;
      setData(next);
      setSaved(saveReview(storage, next));
      // The button just used can go (the last lot decided) or be disabled (nothing left to
      // undo): focus goes to the panel's heading instead of falling to the page.
      const panel = heading.current?.closest("section");
      if (
        panel?.contains(document.activeElement) &&
        (currentLot(next, keys) === null || next.history.length === 0)
      )
        heading.current?.focus();
    },
    [data, storage, keys],
  );
  const act = useCallback(
    (what: Decision | "undo") => {
      update(what === "undo" ? undo(data, keys) : decide(data, keys, what));
    },
    [update, data, keys],
  );

  const key = currentLot(data, keys);
  const lot = key === null ? null : (lots?.features.find((f) => lotKey(f) === key) ?? null);
  useEffect(() => {
    onLot(lot);
  }, [lot, onLot]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const what = KEYS[e.key.toLowerCase()];
      if (what === undefined || ignoredKey(e)) return;
      e.preventDefault();
      act(what);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [act]);

  const [tab, setTab] = useState<PreviewTab>("satellite");
  const counts = reviewCounts(data, keys);
  const pct = counts.total === 0 ? 0 : Math.round((100 * counts.reviewed) / counts.total);

  let body: React.ReactNode;
  if (load === "unavailable") {
    body = (
      <p className={styles["message"]} role="status">
        Empty lots could not load.
      </p>
    );
  } else if (load !== "ok" || !lots) {
    body = (
      <p className={styles["message"]} role="status">
        Loading the lots…
      </p>
    );
  } else if (!lot) {
    body = (
      <p className={styles["message"]} role="status">
        {data.filter === "unreviewed"
          ? `All ${String(counts.total)} lots are reviewed. Export the Free ones below, or pick a filter to look again.`
          : "No lots in this filter."}
      </p>
    );
  } else {
    const centre = lotCentre(lot);
    // Google picks the panorama nearest the lot's centre; there is no frontage to face here.
    const spot = { viewpoint: centre, heading: 0 };
    const kind = lotKindLabel(lot.properties.kind);
    const decision = data.decisions[lotKey(lot)];
    body = (
      <>
        <p className={styles["position"]}>
          Lot {keys.indexOf(lotKey(lot)) + 1} of {keys.length}
          {decision && (
            <span className={styles["marked"]}> · marked {DECISION_NAMES[decision]}</span>
          )}
        </p>
        <p className={styles["visuallyHidden"]} role="status">
          Lot {keys.indexOf(lotKey(lot)) + 1}: {lot.properties.name ?? kind}
        </p>
        <h3 className={styles["title"]}>{lot.properties.name ?? kind}</h3>
        <p className={styles["meta"]}>
          {lot.properties.name ? `${kind} · ` : ""}
          <a
            href={`https://www.openstreetmap.org/${lot.properties.osm}`}
            target="_blank"
            rel="noreferrer"
          >
            {lot.properties.osm} on OpenStreetMap ↗
          </a>
        </p>
        {apiKey ? (
          <div className={styles["preview"]}>
            <Segmented
              label="Preview view"
              value={tab}
              options={[
                { value: "satellite", label: "Satellite" },
                { value: "street", label: "Street View" },
              ]}
              onChange={setTab}
            />
            <iframe
              className={styles["frame"]}
              src={
                tab === "street" ? embedStreetViewUrl(apiKey, spot) : embedViewUrl(apiKey, centre)
              }
              title={
                tab === "street"
                  ? "Street View near the lot (Google Maps)"
                  : "Satellite map of the lot (Google Maps)"
              }
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
            <a
              className={styles["out"]}
              href={tab === "street" ? streetViewUrl(spot) : googleMapsUrl(centre)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open in new tab <span aria-hidden="true">↗</span>
            </a>
          </div>
        ) : (
          <nav className={styles["links"]} aria-label="Check the lot elsewhere">
            <a
              href={googleMapsUrl(centre)}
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
        )}
        <div className={styles["decide"]}>
          <DecideButton
            label="Free"
            shortcut="Y"
            tone="free"
            onClick={() => {
              act("free");
            }}
          />
          <DecideButton
            label="Not free"
            shortcut="N"
            tone="notFree"
            onClick={() => {
              act("not-free");
            }}
          />
          <DecideButton
            label="Skip"
            shortcut="S"
            tone="plain"
            onClick={() => {
              act("skip");
            }}
          />
        </div>
      </>
    );
  }

  return (
    <section
      className={styles["panel"]}
      role="region"
      aria-label="Empty-lots review"
      data-card="lot-review"
      data-lot={lot?.properties.id}
    >
      {/* The panel scrolls inside its own box: a scrolling element that also casts the shadow
          left a grey ghost over the map canvas in Chromium (Stage 8). */}
      <div className={styles["scroll"]}>
        <div className={styles["head"]}>
          <h2 ref={heading} className={styles["heading"]} tabIndex={-1}>
            Empty-lots review
          </h2>
          <button
            type="button"
            className={styles["undo"]}
            aria-label="Undo (Backspace)"
            aria-keyshortcuts="Backspace ArrowLeft"
            disabled={data.history.length === 0}
            onClick={() => {
              act("undo");
            }}
          >
            ‹ Undo <kbd aria-hidden="true">⌫</kbd>
          </button>
        </div>
        <div
          className={styles["bar"]}
          role="progressbar"
          aria-label="Lots reviewed"
          aria-valuemin={0}
          aria-valuemax={counts.total}
          aria-valuenow={counts.reviewed}
        >
          <span style={{ width: `${String(pct)}%` }} />
        </div>
        <p className={styles["counts"]}>
          Reviewed {counts.reviewed} / {counts.total} · {counts.free} free · {counts.notFree} not
          free · {counts.skipped} skipped
        </p>
        <div className={styles["filter"]}>
          <Segmented
            label="Show lots"
            value={data.filter}
            options={FILTERS}
            onChange={(f) => {
              update(setFilter(data, keys, f));
            }}
          />
        </div>
        {!saved && (
          <p className={styles["problem"]} role="alert">
            Not saved in this browser: export before you close the tab.
          </p>
        )}
        {body}
        <div className={styles["export"]}>
          <button
            type="button"
            className={styles["exportButton"]}
            disabled={!lots || counts.free === 0}
            onClick={() => {
              if (!lots) return;
              const at = now();
              const out = exportVerified(lots, data, at);
              download(
                `vacant-lots-reviewed-${at.toISOString().slice(0, 10)}.geojson`,
                JSON.stringify(out),
              );
            }}
          >
            Export verified lots (GeoJSON)
          </button>
          <p className={styles["hint"]}>
            Free lots only. Then run <code>pnpm lots:apply &lt;file&gt;</code> in the repo.
          </p>
        </div>
      </div>
    </section>
  );
}

function DecideButton({
  label,
  shortcut,
  tone,
  onClick,
}: {
  label: string;
  shortcut: string;
  tone: "free" | "notFree" | "plain";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles[tone]}
      aria-label={`${label} (${shortcut})`}
      aria-keyshortcuts={shortcut}
      onClick={onClick}
    >
      {label} <kbd aria-hidden="true">{shortcut}</kbd>
    </button>
  );
}
