// The stage (DESIGN §6, §8 Stage row; T036). Light on purpose: it checks WebGL2, then loads the
// map chunk (MapLibre + Three) with import() from an effect, i.e. after the rail has rendered
// (AC7). Without WebGL2, if the chunk fails to load, or while the 3D context is lost, it shows a
// message and the rail keeps working.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useStore } from "zustand";
import type { Place } from "../data/photon.ts";
import type { VacantLot } from "../data/vacantLots.ts";
import { toLocal, validatePlot } from "../domain/index.ts";
import type { StageMap } from "../map/maplibre.ts";
import { googleMapsKey } from "../map/googleLinks.ts";
import { esriKey, type BaseLayer } from "../map/satellite.ts";
import { walkStart, type WalkControl } from "../map/walk.ts";
import { buildProgress, emitBuildReady } from "../state/build.ts";
import { parallelogramCorner } from "../state/parallelogram.ts";
import { drawingIssues, type AppStore } from "../state/store.ts";
import { Segmented } from "./craft/primitives.tsx";
import { EmptyStage } from "./EmptyStage.tsx";
import { LotFinderCard } from "./LotFinder.tsx";
import { LotReview } from "./LotReview.tsx";
import { isReviewMode } from "./lotReview.ts";
import { MapLinks, MapPreviewCard, type PreviewTab } from "./MapLinks.tsx";
import { selectedLot, type LotFinder, type LotFinderState } from "./lotFinder.ts";
import styles from "./Stage.module.css";
import { useDockLift } from "./useDockLift.ts";
import { useShown } from "./useShown.ts";
import { StreetLevelButton, WalkPad } from "./WalkPad.tsx";
import { SiteChip } from "./SiteStatus.tsx";
import { StageOverlays, type HoveredCut } from "./StageOverlays.tsx";
import { ZoneIntro } from "./ZoneIntro.tsx";
import type { SiteView } from "./useSite.ts";

export type StageStatus = "loading" | "ready" | "no-webgl" | "load-failed" | "context-lost";
type Status = StageStatus;

const NO_3D = "3D isn't available in this browser. Results are still shown.";
const LOAD_FAILED = "The 3D view could not load. Results are still shown.";
const PAUSED = "3D view paused; restoring…";
/** The map chunk has not arrived in this time: treat it as failed (offer a reload). */
const LOAD_TIMEOUT_MS = 15_000;
const IDLE_BUILD = { playing: false, totals: 1 };

/** Room around a lot shown on the map, clear of the empty-lots card (LotFinder.module.css):
 * top-left on wide screens (22rem + margins), along the bottom of the short stage below 768 px.
 * The bottom also clears the design dock on wide screens. */
function lotPadding() {
  const narrow =
    typeof window.matchMedia === "function" && window.matchMedia("(width < 768px)").matches;
  return narrow
    ? { top: 40, right: 32, bottom: 260, left: 32 }
    : { top: 80, right: 80, bottom: 120, left: 420 };
}

/** PK-106: room around the lot under review, clear of the review panel (LotReview.module.css):
 * 24rem top-left on wide screens; up to 55% of the stage along the bottom below 768 px. */
function reviewPadding(stage: HTMLElement | null) {
  const narrow =
    typeof window.matchMedia === "function" && window.matchMedia("(width < 768px)").matches;
  if (!narrow) return { top: 80, right: 80, bottom: 120, left: 440 };
  const h = stage?.clientHeight ?? 0;
  return { top: 32, right: 32, bottom: Math.round(h * 0.55) + 24, left: 32 };
}

/** localStorage, or null where the browser blocks it. */
function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Whether the empty-lots card is open; false without a finder. */
function useFinderOpen(finder: LotFinder | undefined): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => finder?.subscribe(onChange) ?? (() => undefined),
    [finder],
  );
  return useSyncExternalStore(subscribe, () => finder?.getState().open ?? false);
}

/** PK-100: sets --plot-slot-h on the stage (the Plot panel's height plus a gap, 0 when empty), so
 * the status column starts under the panel. A CSS variable, so nothing re-renders as it resizes. */
function usePlotSlotHeight(
  stage: React.RefObject<HTMLElement | null>,
  slot: React.RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    const el = stage.current;
    const box = slot.current;
    if (!el || !box || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const h = Math.round(box.getBoundingClientRect().height);
      el.style.setProperty("--plot-slot-h", h > 0 ? `${String(h + 8)}px` : "0px");
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(box);
    measure();
    return () => {
      sizes.disconnect();
    };
  }, [stage, slot]);
}

export function hasWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    // Release the probe context now; browsers cap how many can be alive at once.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export function Stage({
  store,
  site,
  finder,
  search,
  plotPanel,
  onStatus,
  hoveredCut = null,
}: {
  store: AppStore;
  site: SiteView;
  /** "Find an empty lot" (PK-64); absent in tests that do not need it. */
  finder?: LotFinder | undefined;
  /** Place search for the "No plot yet" card (PK-100 AC1). */
  search?: ((query: string, signal: AbortSignal) => Promise<Place[]>) | undefined;
  /** PK-100 AC2: the floating Plot panel, first in the top-left column (App decides when). */
  plotPanel?: ReactNode;
  /** Tells App whether the 3D view works, so the Plot card can fall back into the rail. */
  onStatus?: ((status: StageStatus) => void) | undefined;
  /** PK-104: the hovered geometric cut row (App clears it while a drawer is open). */
  hoveredCut?: HoveredCut | null;
}) {
  const container = useRef<HTMLDivElement>(null);
  const stageEl = useRef<HTMLDivElement>(null);
  useDockLift(stageEl);
  const plotSlot = useRef<HTMLDivElement>(null);
  usePlotSlotHeight(stageEl, plotSlot);
  const [stageMap, setStageMap] = useState<StageMap | null>(null);
  // Checked once at mount; jsdom and old browsers have no WebGL2.
  const [webgl2] = useState(hasWebGL2);
  const [status, setStatus] = useState<Status>(webgl2 ? "loading" : "no-webgl");
  useEffect(() => {
    onStatus?.(status);
  }, [onStatus, status]);
  const [basemap, setBasemap] = useState<"loading" | "loaded" | "fallback">("loading");
  // Plan or 3D lives in the store, so it is saved with the session (PK-58).
  const mode = useStore(store, (s) => s.view);
  // Neighbours Solid / Ghost / Off in 3D (PK-62), saved with the session too.
  const neighbours = useStore(store, (s) => s.neighbours);
  // Map / Satellite (PK-65): only with an Esri key in the build. Not saved with the session.
  const [satelliteKey] = useState(() => esriKey());
  // PK-105: the Google Maps / Street View preview card, closed until a link-out is clicked.
  const [mapsKey] = useState(() => googleMapsKey());
  const [preview, setPreview] = useState<PreviewTab | null>(null);
  const closePreview = useCallback(() => {
    setPreview(null);
  }, []);
  const [baseLayer, setBaseLayer] = useState<BaseLayer>("map");
  const [satelliteFailed, setSatelliteFailed] = useState(false);
  // PK-106: the hidden Empty-Lots Review (?review-lots=1). Checked once; it replaces the "No plot
  // yet" and Empty lots cards, and each lot it steps to is shown top-down on Satellite (AC2).
  const [reviewing] = useState(() => isReviewMode(window.location.search));
  const [reviewStorage] = useState(browserStorage);
  const [reviewLot, setReviewLot] = useState<VacantLot | null>(null);
  const onReviewLot = useCallback(
    (lot: VacantLot | null) => {
      setReviewLot(lot);
      if (!lot) return;
      if (satelliteKey && !satelliteFailed) setBaseLayer("satellite");
      if (store.getState().view !== "plan") store.getState().setView("plan");
    },
    [store, satelliteKey, satelliteFailed],
  );
  // Street level (PK-66): the map says when it starts and ends (a new place or view ends it too).
  const [walking, setWalking] = useState(false);

  const showRemoved = useStore(store, (s) => s.scenario.showRemoved);
  const roadWidthM = useStore(store, (s) => s.scenario.roadWidthM);
  // The shown result and the place it was computed for change together (same store update), so
  // a preset switch never draws the old envelope at the new plot's origin. The design is drawn
  // inside the envelope it was sized against, and The Cuts shows that class's rules (useShown).
  const { design, shown, lowRiseByChoice } = useShown(store);
  const input = useStore(store, (s) => s.lastValidInput);
  const origin = useMemo(() => (input ? toLocal(input.plot).origin : null), [input]);
  const roadName = input?.roadName ?? "Road";
  const draw = useStore(store, (s) => s.draw);
  const corners = useStore(store, (s) => s.scenario.plot);
  const frontageEdge = useStore(store, (s) => s.scenario.frontageEdge);
  // Crossing edges are drawn red (AC4): from the evaluation once confirmed, and from the corners
  // themselves while they are still being placed (no evaluation exists yet).
  const invalid = useStore(store, (s) =>
    s.draw.mode === "drawing"
      ? s.draw.corners.length >= 3 &&
        validatePlot(s.draw.corners).some((i) => i.code === "PLOT_SELF_INTERSECTS")
      : s.evaluation?.status === "invalid" &&
        s.evaluation.issues.some((i) => i.code === "PLOT_SELF_INTERSECTS"),
  );
  const empty = draw.mode === "idle" && corners.length === 0;
  // PK-64: while the empty-lots card is open, the "No plot yet" card stands aside.
  const findingLots = useFinderOpen(finder);

  // Create the map once; input changes only update it (keeps the camera, US3-6).
  useEffect(() => {
    if (!webgl2) return;
    let cancelled = false;
    let created: StageMap | null = null;
    const fail = (error: unknown) => {
      console.error(error);
      if (!cancelled) setStatus("load-failed");
    };
    const timeout = window.setTimeout(() => {
      fail(new Error(`The map chunk did not load in ${String(LOAD_TIMEOUT_MS)} ms`));
      cancelled = true;
    }, LOAD_TIMEOUT_MS);
    void import("../map/maplibre.ts")
      .then(({ createStageMap }) => {
        if (cancelled || !container.current) return;
        window.clearTimeout(timeout);
        created = createStageMap({
          container: container.current,
          initialPlot: store.getState().scenario.plot,
          // The view and camera of a restored session (PK-58), or of the example clicked while
          // the map chunk was still on its way (Stage 9).
          initialView: store.getState().view,
          initialCamera: store.getState().camera,
          onContextLost: () => {
            setStatus("context-lost");
          },
          onContextRestored: () => {
            setStatus("ready");
          },
          onBasemap: setBasemap,
          satelliteKey,
          onSatelliteError: () => {
            setSatelliteFailed(true);
            setBaseLayer("map");
          },
          draw: {
            onAddCorner: (c) => {
              store.getState().addCorner(c);
            },
            onConfirm: () => {
              store.getState().confirmDrawing();
            },
            onMoveCorner: (i, c) => {
              store.getState().moveCorner(i, c);
            },
            onDragStart: () => {
              store.getState().beginCornerDrag();
            },
            onDragEnd: () => {
              store.getState().endCornerDrag();
            },
            onPickEdge: (edge) => {
              store.getState().setFrontageEdge(edge);
            },
            onInsertCorner: (edge, c) => {
              store.getState().insertCorner(edge, c);
            },
            onRemoveCorner: (i) => {
              store.getState().removeCorner(i);
            },
          },
        });
        setStageMap(created);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        window.clearTimeout(timeout);
        fail(error);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      created?.destroy();
    };
  }, [store, webgl2, satelliteKey]);

  // The cinematic build (PK-67): its progress drives the dock's count-up; when it lands, the
  // "build ready" event goes out (AC4). Subscribed before the first update below.
  useEffect(() => {
    if (!stageMap) return;
    const off = stageMap.onBuild((state) => {
      stageEl.current?.setAttribute("data-build", state.phase);
      if (state.phase === "playing") {
        buildProgress.set({ playing: true, totals: state.totals });
      } else {
        buildProgress.set(IDLE_BUILD);
        // Out of MapLibre's render callback, so listeners (narration) may use the map freely.
        const { key } = state;
        queueMicrotask(() => {
          emitBuildReady({ key });
        });
      }
    });
    return () => {
      off();
      buildProgress.set(IDLE_BUILD);
    };
  }, [stageMap]);

  // The place last drawn: null before the first (a restored session keeps its view), "" after
  // a clear (the next place is new). Mirrors the map's own framing rule.
  const place = useRef<string | null>(null);
  useEffect(() => {
    if (!stageMap) return;
    if (!shown || !input || !origin) {
      stageMap.clear();
      buildProgress.set(IDLE_BUILD);
      stageEl.current?.removeAttribute("data-build");
      place.current = "";
      return;
    }
    // A new place (drawn, a lot, an example) builds in 3D (AC1); a what-if tweak keeps the view.
    const newPlace = place.current !== null && place.current !== input.placeKey;
    place.current = input.placeKey;
    stageMap.update(
      {
        origin,
        plot: shown.plot.ccwLocal,
        frontageEdge: shown.plot.frontageEdge,
        envelope: shown.envelope,
        design,
        showRemoved,
        carveKey: input.placeKey,
      },
      input.plot,
    );
    if (newPlace && store.getState().view !== "3d") store.getState().setView("3d");
  }, [store, stageMap, shown, design, input, origin, showRemoved]);

  // Corners being drawn or edited (Story 6). Drawing is done top-down.
  useEffect(() => {
    if (!stageMap) return;
    stageMap.setDraw({
      mode: draw.mode,
      corners: draw.mode === "drawing" ? draw.corners : corners,
      invalid,
      frontageEdge,
      // Three corners: the parallelogram's 4th, previewed until Confirm or a 4th click (PK-59).
      // Only when Confirm would accept it, so the map and the Plot card agree.
      preview:
        draw.mode === "drawing" && drawingIssues(draw.corners).length === 0
          ? parallelogramCorner(draw.corners)
          : null,
    });
  }, [stageMap, draw, corners, invalid, frontageEdge]);
  // The store decides the view (drawing, clearing and a searched place go top-down, the example
  // to 3D, AC3 / PK-57); the map follows it here. Drawing and clearing re-level the camera even
  // when the view was already Plan. A searched place (or "Start over") flies there top-down.
  useEffect(() => {
    if (!stageMap) return;
    return store.subscribe((next, prev) => {
      const startedDrawing = next.draw.mode === "drawing" && prev.draw.mode !== "drawing";
      const cleared = next.scenario.plot.length === 0 && prev.scenario.plot.length > 0;
      const newPreset = next.presetId !== null && next.presetId !== prev.presetId;
      if (next.viewTarget && next.viewTarget !== prev.viewTarget) {
        stageMap.goTo(next.viewTarget.center);
      } else if (next.view !== prev.view || startedDrawing || cleared || newPreset) {
        stageMap.setView(next.view);
      }
    });
  }, [store, stageMap]);

  useEffect(() => stageMap?.onWalk(setWalking), [stageMap]);
  const holdWalk = useCallback(
    (control: WalkControl, down: boolean) => {
      stageMap?.holdWalk(control, down);
    },
    [stageMap],
  );
  const exitWalk = useCallback(() => {
    stageMap?.exitWalk();
  }, [stageMap]);

  useEffect(() => {
    stageMap?.setNeighbours(neighbours);
  }, [stageMap, neighbours]);

  useEffect(() => {
    stageMap?.setBaseLayer(baseLayer);
  }, [stageMap, baseLayer]);

  // PK-64: the possibly vacant lots. Loaded once the map is up, highlighted when zoomed in; a
  // click on one opens the empty-lots card on it (not while drawing, where a click is a corner).
  useEffect(() => {
    if (!stageMap || !finder) return;
    void finder.getState().ensureLoaded();
    const show = (s: LotFinderState, prev?: LotFinderState) => {
      if (s.lots !== prev?.lots) stageMap.setLots(s.lots);
      const lot = selectedLot(s);
      const before = prev ? selectedLot(prev) : null;
      if (lot === before) return;
      // Looking at a lot is a top-down job: the store's view follows, then the map flies to it.
      if (lot && store.getState().view !== "plan") store.getState().setView("plan");
      stageMap.showLot(lot, lotPadding());
    };
    show(finder.getState());
    const offFinder = finder.subscribe(show);
    // In the review (PK-106) a click on a lot does not open the Empty lots card.
    const offClick = reviewing
      ? () => undefined
      : stageMap.onLotClick((id) => {
          finder.getState().pick(id);
        });
    return () => {
      offFinder();
      offClick();
    };
  }, [store, stageMap, finder, reviewing]);

  // PK-106 AC2: the map flies to the lot under review.
  useEffect(() => {
    if (!stageMap || !reviewing) return;
    stageMap.showLot(reviewLot, reviewPadding(stageEl.current));
  }, [stageMap, reviewing, reviewLot]);

  // The surrounding city (Story 5): drawn once loaded, with the plot's buildings hidden.
  const siteLayer = site.status === "ok" ? site.layer : null;
  useEffect(() => {
    stageMap?.setSite(siteLayer);
  }, [stageMap, siteLayer]);

  // For tests and tools: whether the camera has settled, and how often it has moved, so a test
  // can check no input moves it (US3-6). Written directly, no re-render.
  useEffect(() => {
    let moves = 0;
    return stageMap?.onCameraIdle((idle) => {
      if (!idle) moves += 1;
      // Saved with the session (PK-58), so a refresh opens on the same view.
      else store.getState().setCamera(stageMap.camera());
      stageEl.current?.setAttribute("data-camera-idle", String(idle));
      stageEl.current?.setAttribute("data-camera-moves", String(moves));
    });
  }, [store, stageMap]);

  const hidden = status === "no-webgl" || status === "load-failed";

  // Map / Satellite, Esri's credit while the imagery shows (MapLibre's compact credit folds away
  // on the first drag, and the design dock covers it on wide screens), and a status line that is
  // always mounted, so "unavailable" is announced when it appears (PK-65 Stage 9).
  const baseToggle =
    satelliteKey === null ? null : (
      <div className={styles["baseLayer"]}>
        {!satelliteFailed && (
          <Segmented
            label="Base map"
            value={baseLayer}
            options={[
              { value: "map", label: "Map" },
              { value: "satellite", label: "Satellite" },
            ]}
            onChange={setBaseLayer}
          />
        )}
        {!satelliteFailed && baseLayer === "satellite" && (
          <p className={styles["credit"]}>Powered by Esri</p>
        )}
        <p
          className={satelliteFailed ? styles["chip"] : styles["visuallyHidden"]}
          role="status"
          data-testid="satellite-status"
        >
          {satelliteFailed ? "Satellite imagery is unavailable." : ""}
        </p>
      </div>
    );
  const env = shown?.envelope;

  // PK-105: the preview card needs a plot and the ready 3D view. When either goes (Start over, a
  // lost context), the card closes for good: a later plot starts with it closed (AC1), instead of
  // it popping back and taking focus. Reset during render, like App's railWasShown.
  const previewable = Boolean(mapsKey && origin && shown && status === "ready");
  if (preview && !previewable) setPreview(null);

  // The site-data chip shares the status column with the design note (inside the overlays), or
  // stands alone while the map is still loading.
  const chip =
    status === "loading" || status === "ready" ? (
      <SiteChip site={site} basemapLoading={status === "loading" || basemap === "loading"} />
    ) : null;

  return (
    <div
      ref={stageEl}
      className={styles["stage"]}
      data-status={status}
      data-envelope-area={env ? Math.round(env.insetAreaM2) : undefined}
      data-view={mode}
      data-neighbours={neighbours}
      data-base-layer={baseLayer}
      data-walking={walking}
      data-plot-corners={shown ? shown.plot.ccwLocal.length : undefined}
      data-frontage-edge={shown ? shown.plot.frontageEdge : undefined}
      data-mesh-tris={env ? env.mesh.indices.length / 3 : undefined}
      data-inset-empty={env ? String(env.insetPolygon.length === 0) : undefined}
      data-design={design?.typology}
      data-design-floors={design ? design.floorsAbove : undefined}
      data-site={site.status}
      data-site-hidden={siteLayer ? siteLayer.hidden.size : undefined}
    >
      <div ref={container} className={styles["map"]} hidden={hidden} />
      {status === "no-webgl" && (
        <div className={styles["message"]} role="alert">
          {NO_3D}
        </div>
      )}
      {status === "load-failed" && (
        <div className={styles["message"]} role="alert">
          <p>{LOAD_FAILED}</p>
          <button
            type="button"
            className={styles["messageButton"]}
            onClick={() => {
              window.location.reload();
            }}
          >
            Reload
          </button>
        </div>
      )}
      {status === "context-lost" && (
        <div className={styles["message"]} role="status">
          {PAUSED}
        </div>
      )}
      {/* The zone's name while zoomed out (PK-63). */}
      {status === "ready" && stageMap && (
        <ZoneIntro stageMap={stageMap} atTop={corners.length === 0 || draw.mode !== "idle"} />
      )}
      {/* Not over a "could not load" message: the Plot card offers the same choices. */}
      {empty && !findingLots && !reviewing && (status === "loading" || status === "ready") && (
        <EmptyStage store={store} finder={finder} search={search} />
      )}
      {finder && !reviewing && <LotFinderCard store={store} finder={finder} />}
      {finder && reviewing && (
        <LotReview finder={finder} apiKey={mapsKey} storage={reviewStorage} onLot={onReviewLot} />
      )}
      {/* PK-100 AC2: one stable slot for the Plot panel, so it never remounts (and drops focus)
          when the overlays below swap; the status column moves down by its height. */}
      <div ref={plotSlot} className={styles["plotSlot"]} hidden={!plotPanel || reviewing}>
        {plotPanel}
      </div>
      {status === "ready" && stageMap && shown ? (
        <StageOverlays
          stageMap={stageMap}
          evaluation={shown}
          design={design}
          lowRiseByChoice={lowRiseByChoice}
          roadName={roadName}
          roadWidthM={roadWidthM ?? 0}
          mode={mode}
          onMode={(m) => {
            store.getState().setView(m);
          }}
          neighbours={neighbours}
          onNeighbours={(m) => {
            store.getState().setNeighbours(m);
          }}
          chip={chip}
          baseToggle={baseToggle}
          hoveredCut={hoveredCut}
          onReplay={() => {
            // The map heads for 3D first, so the store's switch does not restart the camera.
            stageMap.replayBuild();
            store.getState().setView("3d");
          }}
          streetLevel={
            origin && (
              <StreetLevelButton
                walking={walking}
                onClick={() => {
                  if (walking) {
                    stageMap.exitWalk();
                    return;
                  }
                  stageMap.startWalk(
                    walkStart(
                      origin,
                      shown.plot.ccwLocal,
                      shown.plot.frontageEdge,
                      roadWidthM ?? 0,
                    ),
                  );
                }}
              />
            )
          }
          links={
            origin && (
              <MapLinks
                origin={origin}
                plot={shown.plot.ccwLocal}
                frontageEdge={shown.plot.frontageEdge}
                roadWidthM={roadWidthM ?? 0}
                apiKey={mapsKey}
                preview={preview}
                onPreview={setPreview}
              />
            )
          }
        />
      ) : (
        chip && (
          <div className={styles["topBar"]}>
            <div className={styles["topLeft"]}>{chip}</div>
            {status === "ready" && baseToggle && (
              <div className={styles["controls"]}>{baseToggle}</div>
            )}
          </div>
        )
      )}
      {/* PK-105: follows the plot shown; gone with it (or with the 3D view's overlays). */}
      {preview && previewable && mapsKey && origin && shown && (
        <MapPreviewCard
          apiKey={mapsKey}
          origin={origin}
          plot={shown.plot.ccwLocal}
          frontageEdge={shown.plot.frontageEdge}
          roadWidthM={roadWidthM ?? 0}
          tab={preview}
          onTab={setPreview}
          onClose={closePreview}
        />
      )}
      {/* Not while the 3D view is paused (lost context): there is nothing to walk in. */}
      {walking && stageMap && status === "ready" && <WalkPad onHold={holdWalk} onExit={exitWalk} />}
    </div>
  );
}
