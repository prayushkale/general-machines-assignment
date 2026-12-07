// Session persistence (PK-58, spec 002 S4): the plot, its settings and the view are saved to
// localStorage (debounced, versioned key) and restored on the next load. A saved session is
// checked with valibot and then against the domain's own rules; anything that fails, an old
// version included, is ignored and the app starts empty. The share link (PK-44, urlSync.ts)
// carries the same saved shape and is checked by the same `checkSession`.
import * as v from "valibot";
import {
  DEFAULT_ASSUMPTIONS,
  MAX_CORNERS,
  RULESETS,
  assumptionIssues,
  type LngLat,
  type ZoneCode,
} from "../domain/index.ts";
import { EXAMPLE_PRESET_ID, PRESETS } from "./presets.ts";
import {
  ROAD_MAX_M,
  ROAD_MIN_M,
  createAppStore,
  type AppState,
  type AppStore,
  type RestoredState,
} from "./store.ts";
import { browserFrame, type RequestFrame } from "./scheduler.ts";

export const SESSION_KEY = "bb:session:v1";
/** Wait this long after the last change before writing (a drag fires many changes). */
export const SAVE_DELAY_MS = 400;
const LOG = "[session]";

const finiteIn = (min: number, max: number) =>
  v.pipe(v.number(), v.finite(), v.minValue(min), v.maxValue(max));
const Corner = v.tuple([finiteIn(-180, 180), finiteIn(-90, 90)]);
const Corners = v.pipe(v.array(Corner), v.maxLength(MAX_CORNERS));
const Text = v.pipe(v.string(), v.maxLength(500));
const ZONE_CODES = Object.keys(RULESETS) as [ZoneCode, ...ZoneCode[]];

/** Assumption overrides: the same shape as DEFAULT_ASSUMPTIONS, any field may be left out. The
 * ranges are checked afterwards with the domain's own `assumptionIssues`. */
const Num = v.pipe(v.number(), v.finite());
const opt = v.exactOptional;
const AssumptionsSchema = v.strictObject({
  efficiency: opt(Num),
  condoUnitM2: opt(Num),
  hotelRoomM2: opt(Num),
  f2f: opt(
    v.strictObject({ residential: Num, hotel: Num, office: Num, retail: Num, parking: Num }),
  ),
  podiumFloors: opt(Num),
  basementLevels: opt(Num),
  parkingM2PerSpace: opt(Num),
  mixedSplit: opt(v.strictObject({ retail: Num, office: Num, residential: Num })),
});

const SessionSchema = v.strictObject({
  v: v.literal(1),
  presetId: v.nullable(Text),
  /** The confirmed plot (while drawing: the one the drawing replaces); empty before any plot. */
  plot: Corners,
  /** Corners placed so far while drawing; null when not drawing. */
  drawing: v.nullable(Corners),
  frontageEdge: v.pipe(v.number(), v.integer(), v.minValue(0)),
  roadWidthM: v.nullable(
    v.pipe(v.number(), v.integer(), v.minValue(ROAD_MIN_M), v.maxValue(ROAD_MAX_M)),
  ),
  roadWidthSource: v.picklist(["preset", "estimate", "user", "unset"]),
  zoneOverride: v.nullable(v.picklist(ZONE_CODES)),
  nearStation: v.boolean(),
  stationByUser: v.boolean(),
  buildingType: v.picklist([
    "office-retail",
    "condo",
    "hotel-retail",
    "retail-leisure",
    "mixed",
    "recommend",
  ]),
  assumptions: AssumptionsSchema,
  selectedDesign: v.picklist(["slab", "podium-tower", "stepped"]),
  showRemoved: v.boolean(),
  zone: v.variant("status", [
    v.strictObject({ status: v.literal("known"), code: Text }),
    v.strictObject({ status: v.literal("reading") }),
    v.strictObject({ status: v.literal("outside") }),
    v.strictObject({ status: v.literal("unavailable") }),
  ]),
  roadName: v.nullable(Text),
  roadNote: Text,
  view: v.picklist(["plan", "3d"]),
  neighbours: v.picklist(["solid", "ghost", "off"]),
  // A bad camera alone is dropped (the map then frames the plot), not the whole session.
  camera: v.fallback(
    v.nullable(
      v.strictObject({
        center: Corner,
        zoom: finiteIn(0, 24),
        bearing: finiteIn(-360, 360),
        pitch: finiteIn(0, 90),
      }),
    ),
    null,
  ),
});

export type SavedSession = v.InferOutput<typeof SessionSchema>;

/** The part of the app state a refresh should bring back. */
export function snapshot(s: AppState): SavedSession {
  // While drawing, the place is the one Cancel goes back to; building type and assumptions
  // changed meanwhile are kept by Cancel, so they come from the current scenario.
  const over = s.draw.mode === "drawing" ? s.drawingOver : null;
  const place = over ?? s;
  const sc = over
    ? {
        ...over.scenario,
        buildingType: s.scenario.buildingType,
        assumptions: s.scenario.assumptions,
      }
    : s.scenario;
  return {
    v: 1,
    presetId: place.presetId,
    plot: sc.plot.map(([lng, lat]) => [lng, lat]),
    drawing: s.draw.mode === "drawing" ? s.draw.corners.map(([lng, lat]) => [lng, lat]) : null,
    frontageEdge: sc.frontageEdge,
    roadWidthM: sc.roadWidthM,
    roadWidthSource: sc.roadWidthSource,
    zoneOverride: sc.zoneOverride,
    nearStation: sc.nearStation,
    stationByUser: place.stationByUser,
    buildingType: sc.buildingType,
    assumptions: sc.assumptions,
    selectedDesign: sc.selectedDesign,
    showRemoved: sc.showRemoved,
    zone: place.zone,
    roadName: place.roadName,
    roadNote: place.roadNote,
    view: s.view,
    neighbours: s.neighbours,
    camera: s.camera ? { ...s.camera, center: [s.camera.center[0], s.camera.center[1]] } : null,
  };
}

/** The widest a plot (or the corners being drawn) may span, in degrees of longitude and of
 * latitude: about 11 km, far beyond any real lot. A share link is anyone's input, and a
 * continent-sized plot freezes the engine for seconds at every boot (Stage 9 security review). */
export const MAX_PLOT_SPAN_DEG = 0.1;

const withinSpan = (corners: readonly (readonly [number, number])[]): boolean => {
  if (corners.length === 0) return true;
  const lngs = corners.map((c) => c[0]);
  const lats = corners.map((c) => c[1]);
  return (
    Math.max(...lngs) - Math.min(...lngs) <= MAX_PLOT_SPAN_DEG &&
    Math.max(...lats) - Math.min(...lats) <= MAX_PLOT_SPAN_DEG
  );
};

/** Checks the schema can't express: they would otherwise crash or mislead the restored app. */
function consistent(s: SavedSession): boolean {
  if (!withinSpan(s.plot) || !withinSpan(s.drawing ?? [])) return false;
  const n = s.plot.length;
  if (n > 0 && n < 3) return false;
  if (n > 0 ? s.frontageEdge >= n : s.frontageEdge !== 0) return false;
  if (s.presetId !== null && (n === 0 || !PRESETS.some((p) => p.id === s.presetId))) return false;
  return assumptionIssues({ ...DEFAULT_ASSUMPTIONS, ...s.assumptions }).length === 0;
}

/** A saved session, or null for nothing saved, unreadable JSON, an old version or bad data. */
export function parseSession(raw: string | null): SavedSession | null {
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    console.warn(`${LOG} ignored: not JSON`);
    return null;
  }
  return checkSession(json);
}

/** Parsed JSON as a session, or null when it fails the schema or the domain's own checks.
 * `log` names the source in the warning (a saved session, a share link). */
export function checkSession(json: unknown, log = LOG): SavedSession | null {
  // A dropped session is logged, so a schema that drifts from `snapshot` is noticed.
  const result = v.safeParse(SessionSchema, json);
  if (!result.success) {
    const paths = result.issues.map((i) => v.getDotPath(i) ?? "(root)");
    console.warn(`${log} ignored: does not match v1 at`, paths.join(", "));
    return null;
  }
  if (!consistent(result.output)) {
    console.warn(`${log} ignored: inconsistent plot (size, corners), preset or assumptions`);
    return null;
  }
  return result.output;
}

/** The store state a saved session restores to. */
export function restoredState(s: SavedSession): RestoredState {
  const preset = PRESETS.find((p) => p.id === s.presetId);
  const plot: readonly LngLat[] = s.plot;
  return {
    presetId: s.presetId,
    scenario: {
      plot,
      frontageEdge: s.frontageEdge,
      roadWidthM: s.roadWidthM,
      roadWidthSource: s.roadWidthSource,
      zoneOverride: preset ? (s.zoneOverride ?? preset.zone) : s.zoneOverride,
      // The example's own answer unless the user changed it: sessions and links saved before
      // PK-85 hold the old hard-coded No.
      nearStation: preset && !s.stationByUser ? preset.nearStation : s.nearStation,
      buildingType: s.buildingType,
      assumptions: s.assumptions,
      selectedDesign: s.selectedDesign,
      showRemoved: s.showRemoved,
    },
    // The example's zone comes from the preset; a drawn plot's is what was read for it.
    zone: preset
      ? { status: "known", code: preset.zone }
      : plot.length > 0
        ? s.zone
        : { status: "reading" },
    draw: plot.length > 0 && !preset ? { mode: "editing" } : { mode: "idle" },
    drawing: s.drawing,
    roadName: s.roadName,
    roadNote: s.roadNote,
    view: s.view,
    neighbours: s.neighbours,
    camera: s.camera,
    stationByUser: s.stationByUser,
  };
}

/** The saved session in `storage`, or null. A storage that throws (private mode) counts as none. */
export function loadSession(storage: Storage): SavedSession | null {
  try {
    return parseSession(storage.getItem(SESSION_KEY));
  } catch (error) {
    console.error(`${LOG} could not read`, error);
    return null;
  }
}

export interface SessionSaver {
  /** Writes a pending change now. */
  flush: () => void;
  /** Writes the current session now, changed or not. */
  saveNow: () => void;
  /** Drops a pending change and removes the saved session. */
  clear: () => void;
  /** Stops saving (tests, unmount). */
  stop: () => void;
}

/** Saves the store's session `SAVE_DELAY_MS` after the last change, and at once when the page is
 * hidden (a refresh inside the delay). Writes only when the saved part has changed. */
export function persistSession(store: AppStore, storage: Storage): SessionSaver {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let written = JSON.stringify(snapshot(store.getState()));
  const write = (force = false) => {
    timer = null;
    const next = JSON.stringify(snapshot(store.getState()));
    if (next === written && !force) return;
    written = next;
    try {
      storage.setItem(SESSION_KEY, next);
    } catch (error) {
      // Quota or private mode: the app keeps working, it just won't survive a refresh.
      console.error(`${LOG} could not save`, error);
    }
  };
  const flush = () => {
    if (timer === null) return;
    clearTimeout(timer);
    write();
  };
  const unsubscribe = store.subscribe(() => {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      write();
    }, SAVE_DELAY_MS);
  });
  window.addEventListener("pagehide", flush);
  return {
    flush,
    saveNow: () => {
      if (timer !== null) clearTimeout(timer);
      write(true);
    },
    clear: () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      written = JSON.stringify(snapshot(store.getState()));
      try {
        storage.removeItem(SESSION_KEY);
      } catch (error) {
        console.error(`${LOG} could not clear`, error);
      }
    },
    stop: () => {
      flush();
      unsubscribe();
      window.removeEventListener("pagehide", flush);
    },
  };
}

/** `window.localStorage`, or null where reading it throws (site data blocked in Chrome). */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch (error) {
    console.error(`${LOG} storage unavailable; this session will not be kept`, error);
    return null;
  }
}

/** What to boot on instead of the saved session: a share link's scenario (it then replaces the
 * saved session), or a preset (the example a damaged link falls back to; the saved session is
 * left as it was until the user changes something). */
export type SessionBoot = { saved: SavedSession } | { presetId: string };

const bootStore = (frame: RequestFrame, boot: SessionBoot) =>
  "saved" in boot
    ? createAppStore(frame, null, restoredState(boot.saved))
    : createAppStore(frame, boot.presetId);

/** The store for `boot`, or for the saved session. A restore that throws (valid data the engine
 * still fails on) starts empty, or on the example for a link, and reports `failed`. */
function firstStore(
  frame: RequestFrame,
  boot: SessionBoot | null,
  saved: SavedSession | null,
): { store: AppStore; failed: boolean } {
  try {
    return {
      store: boot
        ? bootStore(frame, boot)
        : createAppStore(frame, null, saved ? restoredState(saved) : null),
      failed: false,
    };
  } catch (error) {
    console.error(`${LOG} could not restore; starting ${boot ? "on the example" : "empty"}`, error);
    return {
      store: boot ? createAppStore(frame, EXAMPLE_PRESET_ID) : createAppStore(frame),
      failed: true,
    };
  }
}

/** The app's store, restored from `storage` (or booted on `boot`) and saved back to it, plus
 * "Start over". With no storage the app works as before, without persistence.
 * `restoreFailed`: the restore threw (see `firstStore`). */
export function startSession(
  storage: Storage | null,
  requestFrame: RequestFrame = browserFrame,
  boot: SessionBoot | null = null,
): { store: AppStore; startOver: () => void; stop: () => void; restoreFailed: boolean } {
  if (!storage) {
    const { store, failed } = firstStore(requestFrame, boot, null);
    return {
      store,
      startOver: () => {
        store.getState().startOver();
      },
      stop: () => undefined,
      restoreFailed: failed,
    };
  }
  const { store, failed } = firstStore(requestFrame, boot, boot ? null : loadSession(storage));
  // A saved session that fails at boot would fail every page load the same way: drop it. A link
  // that fails says nothing about the saved session, so that one is kept.
  if (failed && !boot) {
    try {
      storage.removeItem(SESSION_KEY);
    } catch (removeError) {
      console.error(`${LOG} could not clear`, removeError);
    }
  }
  const saver = persistSession(store, storage);
  // A link replaces the session now, so a later visit without the link opens it too.
  if (boot && "saved" in boot && !failed) saver.saveNow();
  return {
    store,
    startOver: () => {
      store.getState().startOver();
      saver.clear();
    },
    stop: saver.stop,
    restoreFailed: failed,
  };
}
