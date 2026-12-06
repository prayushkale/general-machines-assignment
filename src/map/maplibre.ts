// MapLibre stage (ADR-001, T033): OpenFreeMap basemap with a plain-haze fallback, Plan|3D camera,
// recentre, DPR ≤ 2 and context lost/restored handling. Loaded lazily after the first result (AC7).
import "maplibre-gl/dist/maplibre-gl.css";
import {
  LngLat as MapLngLat,
  LngLatBounds,
  Map as MapLibreMap,
  setWorkerUrl,
  type PaddingOptions,
  type StyleSpecification,
} from "maplibre-gl";
// MapLibre parses tiles in a Web Worker shipped as its own file; Vite bundles it and gives its URL.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import type { VacantLotCollection } from "../data/schemas.ts";
import type { VacantLot } from "../data/vacantLots.ts";
import type { LngLat } from "../domain/index.ts";
import { createDrawControl, type DrawHandlers, type DrawView } from "./draw.ts";
import { stagePixelRatio } from "./pixelRatio.ts";
import {
  neighboursLook,
  readNeighboursLook,
  setCityOverImagery,
  setNeighboursLook,
  SITE_CITY_LAYERS,
  syncSiteLayers,
  type NeighboursMode,
  type SiteLayerData,
} from "./siteLayers.ts";
import { lotClickOpens, syncVacantLots, VACANT_FILL_LAYER } from "./vacantLayers.ts";
import {
  isSatelliteError,
  readBaseLayer,
  SATELLITE_SOURCE,
  satelliteHealth,
  satellitePlacement,
  syncSatellite,
  type BaseLayer,
} from "./satellite.ts";
import { createThreeLayer, type EnvelopeScene, type Projector } from "./threeLayer.ts";
import {
  clampToZone,
  syncZoneIntro,
  syncZoneOutline,
  ZONE_BBOX,
  ZONE_INTRO_BOTTOM_LAYER,
  ZONE_OUTLINE_LAYER,
  zoneIntroPlacement,
  zoneLimits,
} from "./zone.ts";

/** Camera moves on screen use a strong ease-in-out (PK-54 Emil pass; MapLibre defaults to CSS
 *  `ease`, which drifts at the end). Cubic in-out, close to --ease-in-out. */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** OpenFreeMap (no key; TECH_RESEARCH §3.5). */
export const BASEMAP_URL = "https://tiles.openfreemap.org/styles/positron";
/** No basemap answer in this time → plain haze ground; plot and envelope still draw. */
const BASEMAP_TIMEOUT_MS = 8_000;
/** Tile/source errors after the basemap loaded before the stage says the city could not load. */
const BASEMAP_MAX_ERRORS = 3;
/** Imagery tile errors before the stage gives up on satellite (one bad tile is not a bad key). */
const SATELLITE_MAX_ERRORS = 3;

const HAZE_STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: "haze", type: "background", paint: { "background-color": "#e6eae8" } }],
};

export type ViewMode = "plan" | "3d";

const CAMERA: Record<ViewMode, { pitch: number; bearing: number }> = {
  plan: { pitch: 0, bearing: 0 },
  "3d": { pitch: 60, bearing: -20 },
};

/** Where the camera is, to save and restore it with the session (PK-58). */
export interface CameraView {
  center: LngLat;
  zoom: number;
  bearing: number;
  pitch: number;
}

export interface StageMap {
  update(scene: EnvelopeScene, plotLngLat: readonly LngLat[]): void;
  /** No result to draw (empty stage, or a new plot being drawn). */
  clear(): void;
  /** Corners being drawn or edited (Story 6). */
  setDraw(view: DrawView): void;
  /** Move the map to a searched place, top-down, at street level (AC3). */
  goTo(center: LngLat): void;
  /** The surrounding city (Story 5), or null for plain ground. */
  setSite(site: SiteLayerData | null): void;
  setView(mode: ViewMode): void;
  /** Plan shows flat footprints; this picks how 3D shows neighbours (PK-62). */
  setNeighbours(mode: NeighboursMode): void;
  /** The street map or Esri's satellite imagery under the city (PK-65; needs `satelliteKey`). */
  setBaseLayer(layer: BaseLayer): void;
  recentre(): void;
  onFrame(listener: (project: Projector) => void): () => void;
  onRotate(listener: (bearing: number) => void): () => void;
  /** The OSM "possibly vacant" lots (PK-64), or null for none. */
  setLots(lots: VacantLotCollection | null): void;
  /** Outline this lot and fly to it, top-down, inside `padding` (px, clear of the card over
   * the map); null only removes the outline. */
  showLot(lot: VacantLot | null, padding?: PaddingOptions): void;
  /** A lot was clicked (not while drawing, nor on a plot edge). Returns an unsubscribe. */
  onLotClick(listener: (id: number) => void): () => void;
  /** Called with the zoom now and on every zoom change (PK-63). Returns an unsubscribe. */
  onZoom(listener: (zoom: number) => void): () => void;
  /** true once the camera has stopped and the frame is drawn; false while it moves. */
  onCameraIdle(listener: (idle: boolean) => void): () => void;
  camera(): CameraView;
  destroy(): void;
}

export interface StageMapOptions {
  container: HTMLElement;
  initialPlot: readonly LngLat[];
  /** Restored from the session; otherwise 3D with a plot, Plan without. */
  initialView?: ViewMode;
  /** Restored from the session; otherwise the plot (or central Bangkok) is framed. */
  initialCamera?: CameraView | null;
  /** The 3D context was lost: the stage says it is paused; results stay. */
  onContextLost: () => void;
  /** The context is back and the scene is drawn again. */
  onContextRestored: () => void;
  onBasemap: (status: "loaded" | "fallback") => void;
  /** The Esri key (PK-65), or null: then there is no satellite layer at all. */
  satelliteKey: string | null;
  /** The imagery would not load (bad or expired key, Esri down): the map is back on screen. */
  onSatelliteError: () => void;
  draw: DrawHandlers;
}

/** Room around the plot so a tall envelope and its callouts stay in view. */
const MARGIN_M = 220;
const M_PER_DEG_LAT = 111_320;

function boundsOf(plot: readonly LngLat[]): LngLatBounds {
  const b = new LngLatBounds();
  for (const [lng, lat] of plot) {
    const dLat = MARGIN_M / M_PER_DEG_LAT;
    const dLng = dLat / Math.cos((lat * Math.PI) / 180);
    b.extend([lng - dLng, lat - dLat]);
    b.extend([lng + dLng, lat + dLat]);
  }
  return b;
}

setWorkerUrl(workerUrl);

export function createStageMap(opts: StageMapOptions): StageMap {
  // No plot yet (the empty first load, PK-57): start top-down, ready to draw.
  let mode: ViewMode = opts.initialView ?? (opts.initialPlot.length > 0 ? "3d" : "plan");
  let plot = opts.initialPlot;
  let carveKey: string | null = null;
  let site: SiteLayerData | null = null;
  let neighbours: NeighboursMode = "solid";
  let baseLayer: BaseLayer = "map";
  let lots: VacantLotCollection | null = null;
  let selectedLot: number | null = null;
  let drawMode: DrawView["mode"] = "idle";
  let drawCorners: DrawView["corners"] = [];
  // Sources can be added only between a "style.load" and the next setStyle. (isStyleLoaded()
  // also waits for tiles, so a city arriving mid-load would be dropped.)
  let styleReady = false;
  const three = createThreeLayer();
  // No plot yet (the empty first load): the whole พ.5 zone, top-down (PK-61).
  const startBounds = plot.length > 0 ? boundsOf(plot) : new LngLatBounds([...ZONE_BBOX]);
  const cameraMs = (ms: number) =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
  // The neighbours' look on screen, read back from the map's layers so the E2E tests check
  // what is drawn (PK-62): "none" without a city, "mixed" or "error" when a switch failed.
  const writeLook = () => {
    let look: string;
    try {
      look = styleReady ? readNeighboursLook(map) : "none";
    } catch (error) {
      console.error(error);
      look = "error";
    }
    opts.container.dataset["neighboursLook"] = look;
    // The zone intro's place in the layer stack (PK-63), for the same tests.
    let intro: string;
    try {
      intro = styleReady
        ? zoneIntroPlacement(
            map.getStyle().layers.map((l) => l.id),
            SITE_CITY_LAYERS,
          )
        : "none";
    } catch (error) {
      console.error(error);
      intro = "error";
    }
    opts.container.dataset["zoneIntro"] = intro;
    // The imagery's place: under the city, the zone layers and the envelope (PK-65).
    let imagery: string;
    try {
      imagery = styleReady
        ? satellitePlacement(
            map.getStyle().layers.map((l) => l.id),
            [...SITE_CITY_LAYERS, ZONE_INTRO_BOTTOM_LAYER, ZONE_OUTLINE_LAYER, three.layer.id],
          )
        : "none";
    } catch (error) {
      console.error(error);
      imagery = "error";
    }
    opts.container.dataset["satellite"] = imagery;
  };
  const applyLook = () => {
    try {
      setNeighboursLook(map, neighboursLook(mode, neighbours));
    } catch (error) {
      console.error(error);
    }
    writeLook();
  };
  // Satellite imagery (PK-65) sits under the city and the zone intro, over the basemap's own
  // layers. Added on every style load, before the city, so the city always lands above it.
  const drawSatellite = () => {
    try {
      syncSatellite(map, opts.satelliteKey, baseLayer, ZONE_INTRO_BOTTOM_LAYER);
      setCityOverImagery(map, readBaseLayer(map) === "satellite");
    } catch (error) {
      console.error(error);
    }
    opts.container.dataset["baseLayer"] = styleReady ? readBaseLayer(map) : "map";
  };
  // The city is context: a failure drawing it is logged and must not stop the basemap or the
  // envelope (it runs inside MapLibre's "style.load" handler below).
  const drawSite = () => {
    try {
      // Under the zone outline: zone lines mostly run along roads, which would hide them. And
      // under the zone intro (PK-63), whose dim and tint must cover the city. The road names stay
      // above both, so the dashed line never runs through them and they stay readable.
      syncSiteLayers(map, site, {
        beforeId: ZONE_INTRO_BOTTOM_LAYER,
        labelBeforeId: three.layer.id,
        fadeMs: cameraMs(200),
        look: neighboursLook(mode, neighbours),
      });
      // A city drawn while the imagery is on fades like the one already there (PK-65).
      setCityOverImagery(map, readBaseLayer(map) === "satellite");
    } catch (error) {
      console.error(error);
    }
    writeLook();
  };

  // Keep the canvas within MapLibre's maxCanvasSize ourselves (PK-52): MapLibre would shrink it
  // too, but with a console warning. It checks the size inside its own resize, before any
  // "resize" event, so the ratio must change first: this observer is created before the map's,
  // and resize observers are notified in the order they were created.
  const ratioFor = () =>
    stagePixelRatio(
      opts.container.clientWidth,
      opts.container.clientHeight,
      window.devicePixelRatio,
    );
  const ratioWatch = new ResizeObserver(() => {
    const next = ratioFor();
    // setPixelRatio resizes the map at once; the 3D layer follows the canvas on its next frame.
    if (next !== map.getPixelRatio()) map.setPixelRatio(next);
  });
  ratioWatch.observe(opts.container);

  // The camera cannot zoom out past the zone or pan away from it (PK-61). The limits follow the
  // container's shape, so they are set again on every resize.
  const limits = zoneLimits(opts.container.clientWidth, opts.container.clientHeight);
  const map = new MapLibreMap({
    container: opts.container,
    style: BASEMAP_URL,
    ...(opts.initialCamera
      ? {
          center: [opts.initialCamera.center[0], opts.initialCamera.center[1]] as [number, number],
          zoom: opts.initialCamera.zoom,
          bearing: opts.initialCamera.bearing,
          pitch: opts.initialCamera.pitch,
        }
      : { bounds: startBounds, fitBoundsOptions: { padding: 40 }, ...CAMERA[mode] }),
    ...(limits && { minZoom: limits.minZoom, maxBounds: limits.maxBounds }),
    transformCameraUpdate: ({ center }) => ({
      center: new MapLngLat(...clampToZone([center.lng, center.lat])),
    }),
    // Near road level (PK-61). The envelope uses MapLibre's own projection matrix, whose near
    // plane follows the camera, so it does not clip at this tilt.
    maxPitch: 85,
    pixelRatio: ratioFor(),
    attributionControl: { compact: true },
  });

  const draw = createDrawControl(map, opts.draw);

  // The lots sit under the zone outline (and so under the plot and the envelope), above the
  // zone intro's fills, which have faded out by the time the lots show (PK-64).
  const drawLots = () => {
    try {
      syncVacantLots(map, lots, selectedLot, ZONE_OUTLINE_LAYER);
    } catch (error) {
      console.error(error);
    }
    opts.container.dataset["lots"] = String(lots?.features.length ?? 0);
    opts.container.dataset["selectedLot"] = selectedLot === null ? "" : String(selectedLot);
  };
  const lotListeners = new Set<(id: number) => void>();
  map.on("click", VACANT_FILL_LAYER, (e) => {
    const target = e.originalEvent.target;
    const opens = lotClickOpens({
      drawMode,
      onPeg: target instanceof Element && target.closest(".survey-peg") !== null,
      onEdge:
        map.getLayer("draw-edge-hit") !== undefined &&
        map.queryRenderedFeatures(e.point, { layers: ["draw-edge-hit"] }).length > 0,
      at: [e.lngLat.lng, e.lngLat.lat],
      plot: drawCorners,
    });
    if (!opens) return;
    const id: unknown = e.features?.[0]?.properties["id"];
    if (typeof id !== "number") return;
    for (const listener of lotListeners) listener(id);
  });
  map.on("mouseenter", VACANT_FILL_LAYER, () => {
    if (drawMode !== "drawing") map.getCanvas().style.cursor = "pointer";
  });
  map.on("mouseleave", VACANT_FILL_LAYER, () => {
    map.getCanvas().style.cursor = drawMode === "drawing" ? "crosshair" : "";
  });

  map.on("resize", () => {
    const next = zoneLimits(opts.container.clientWidth, opts.container.clientHeight);
    if (!next) return;
    map.setMinZoom(next.minZoom);
    map.setMaxBounds(next.maxBounds);
  });
  // The camera, readable by the E2E tests (and devtools) without reaching into MapLibre.
  const writeCamera = () => {
    const b = map.getBounds();
    const el = opts.container;
    el.dataset["zoom"] = map.getZoom().toFixed(3);
    el.dataset["minZoom"] = map.getMinZoom().toFixed(3);
    el.dataset["pitch"] = map.getPitch().toFixed(1);
    el.dataset["viewBounds"] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]
      .map((v) => v.toFixed(5))
      .join(",");
  };
  writeCamera();
  map.on("moveend", writeCamera);
  map.on("resize", writeCamera);

  let basemap: "loading" | "loaded" | "fallback" = "loading";
  const fallback = () => {
    if (basemap !== "loading") return;
    basemap = "fallback";
    styleReady = false;
    map.setStyle(HAZE_STYLE);
    // The city goes with the old style until "style.load" draws it again.
    writeLook();
    opts.onBasemap("fallback");
  };
  const timer = window.setTimeout(fallback, BASEMAP_TIMEOUT_MS);
  // Handling "error" turns off MapLibre's own logging, so log here. Before the basemap settles
  // any error means the haze fallback; after it loaded, repeated tile/source errors mean the
  // basemap is not coming (the city itself comes from our own files, Story 5).
  let laterErrors = 0;
  const satellite = satelliteHealth(SATELLITE_MAX_ERRORS);
  let satelliteLogged = 0;
  map.on("sourcedata", (e) => {
    if (e.sourceId === SATELLITE_SOURCE && e.tile) satellite.loaded();
  });
  map.on("error", (e) => {
    // The imagery is optional: its errors never count against the basemap (PK-65). A bad key
    // fails every tile; only the first few are logged.
    if (isSatelliteError(e)) {
      if (++satelliteLogged <= SATELLITE_MAX_ERRORS) console.error(e.error);
      if (satellite.error(baseLayer)) {
        baseLayer = "map";
        if (styleReady) drawSatellite();
        opts.onSatelliteError();
      }
      return;
    }
    console.error(e.error);
    if (basemap === "loading") fallback();
    else if (basemap === "loaded" && ++laterErrors >= BASEMAP_MAX_ERRORS) {
      basemap = "fallback";
      opts.onBasemap("fallback");
    }
  });
  // Every style load (basemap, fallback, or the rebuild after a lost context) gets the envelope
  // layer on top.
  map.on("style.load", () => {
    if (!map.getLayer(three.layer.id)) map.addLayer(three.layer);
    // Above the basemap and the city, under the plot outline and the envelope (PK-61).
    syncZoneOutline(map, three.layer.id);
    // The zone intro's tint and dimmed city, under the outline (PK-63).
    syncZoneIntro(map, ZONE_OUTLINE_LAYER);
    // The possibly vacant lots, between the intro and the outline (PK-64).
    drawLots();
    // The outline and its pick lines sit under the 3D layer, so the envelope stays on top.
    draw.restyle(three.layer.id);
    styleReady = true;
    // Satellite under the zone intro, before the city is drawn above it (PK-65).
    drawSatellite();
    if (basemap === "loading") {
      basemap = "loaded";
      window.clearTimeout(timer);
      opts.onBasemap("loaded");
    }
    drawSite();
  });
  map.on("webglcontextlost", opts.onContextLost);
  // MapLibre rebuilds the style on restore; "style.load" above re-adds the envelope layer.
  map.on("webglcontextrestored", () => {
    map.triggerRepaint();
    opts.onContextRestored();
  });

  return {
    update(scene, plotLngLat) {
      plot = plotLngLat;
      three.update(scene);
      // A new preset or plot is a new place: frame it. What-if inputs keep the camera (US3-6).
      if (carveKey !== null && carveKey !== scene.carveKey) {
        map.fitBounds(boundsOf(plot), { padding: 40, ...CAMERA[mode], duration: 0 });
      }
      carveKey = scene.carveKey;
    },
    clear() {
      three.clear();
      // Not null: the next place (a preset from the empty card, or the drawn plot) is framed.
      carveKey = "";
    },
    setDraw(view) {
      drawMode = view.mode;
      drawCorners = view.corners;
      draw.set(view);
    },
    setLots(next) {
      lots = next;
      if (styleReady) drawLots();
    },
    showLot(lot, padding = { top: 80, right: 80, bottom: 80, left: 80 }) {
      selectedLot = lot?.properties.id ?? null;
      if (styleReady) drawLots();
      if (!lot) return;
      const b = new LngLatBounds();
      for (const [lng, lat] of lot.geometry.coordinates[0] ?? []) b.extend([lng, lat]);
      mode = "plan";
      if (styleReady) applyLook();
      map.fitBounds(b, {
        padding,
        maxZoom: 18,
        ...CAMERA.plan,
        duration: cameraMs(600),
        easing: easeInOut,
      });
    },
    onLotClick(listener) {
      lotListeners.add(listener);
      return () => lotListeners.delete(listener);
    },
    goTo(center) {
      mode = "plan";
      if (styleReady) applyLook();
      map.flyTo({
        center: [center[0], center[1]],
        zoom: 17,
        ...CAMERA.plan,
        duration: cameraMs(600),
        easing: easeInOut,
      });
    },
    setSite(next) {
      site = next;
      // Before the style is ready there is nothing to add to; "style.load" draws it.
      if (styleReady) drawSite();
    },
    setView(next) {
      mode = next;
      if (styleReady) applyLook();
      map.easeTo({ ...CAMERA[next], duration: cameraMs(400), easing: easeInOut });
    },
    setNeighbours(next) {
      neighbours = next;
      if (styleReady) applyLook();
    },
    setBaseLayer(next) {
      baseLayer = next;
      if (styleReady) drawSatellite();
    },
    recentre() {
      map.fitBounds(boundsOf(plot), {
        padding: 40,
        ...CAMERA[mode],
        duration: cameraMs(400),
        easing: easeInOut,
      });
    },
    onFrame(listener) {
      const off = three.onFrame(listener);
      // A new listener (e.g. overlays remounted after a context restore) needs one frame to lay out.
      map.triggerRepaint();
      return off;
    },
    onRotate(listener) {
      const handler = () => {
        listener(map.getBearing());
      };
      map.on("rotate", handler);
      return () => map.off("rotate", handler);
    },
    onZoom(listener) {
      const handler = () => {
        listener(map.getZoom());
      };
      handler();
      map.on("zoom", handler);
      return () => map.off("zoom", handler);
    },
    onCameraIdle(listener) {
      const moving = () => {
        listener(false);
      };
      const idle = () => {
        listener(true);
      };
      map.on("movestart", moving);
      map.on("idle", idle);
      return () => {
        map.off("movestart", moving);
        map.off("idle", idle);
      };
    },
    camera() {
      // Wrapped to ±180°: a pan across the antimeridian must not make the saved camera invalid.
      const { lng, lat } = map.getCenter().wrap();
      return {
        center: [lng, lat],
        zoom: map.getZoom(),
        bearing: map.getBearing(),
        pitch: map.getPitch(),
      };
    },
    destroy() {
      window.clearTimeout(timer);
      ratioWatch.disconnect();
      draw.destroy();
      map.remove();
    },
  };
}
