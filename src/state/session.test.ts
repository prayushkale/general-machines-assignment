// PK-58 session persistence: autosave (debounced, versioned key), exact restore, corrupted or old
// data ignored (valibot), and "Start over".
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toLngLat, type LngLat } from "../domain/index.ts";
import {
  SESSION_KEY,
  browserStorage,
  loadSession,
  parseSession,
  persistSession,
  restoredState,
  snapshot,
  startSession,
  type SavedSession,
} from "./session.ts";
import { createAppStore, type AppStore } from "./store.ts";

const now = (cb: () => void) => {
  cb();
};
const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y]);
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];
const CAMERA = { center: [100.54, 13.74] as LngLat, zoom: 17.2, bearing: -20, pitch: 55 };

/** A drawn, answered and customised plot: everything the session should carry. */
function customised(): AppStore {
  const store = createAppStore(now);
  const st = store.getState();
  st.startDrawing();
  for (const c of SQUARE) store.getState().addCorner(c);
  store.getState().confirmDrawing();
  store.getState().applySiteAnswers({
    plot: store.getState().scenario.plot,
    zone: { status: "known", code: "พ.5" },
    nearStation: false,
    frontageEdge: 2,
    roadName: "Ratchadamri",
    prefill: { roadWidthM: 30, source: "estimate", note: "Estimated from the map" },
  });
  const s = store.getState();
  s.confirmRoadWidth();
  s.setRoadWidth(24);
  s.setNearStation(true);
  s.setBuildingType("condo");
  s.setAssumptions({ efficiency: 0.8, podiumFloors: 3 });
  s.setSelectedDesign("slab");
  s.setShowRemoved(false);
  s.setView("3d");
  s.setNeighbours("ghost");
  s.setCamera(CAMERA);
  return store;
}

const roundTrip = (store: AppStore) => parseSession(JSON.stringify(snapshot(store.getState())));
const restore = (saved: SavedSession | null) => {
  if (!saved) throw new Error("the session did not parse");
  return createAppStore(now, null, restoredState(saved)).getState();
};

describe("session snapshot and restore (AC1, AC2)", () => {
  it("restores a drawn plot exactly: corners, road edge and width, settings, design, assumptions, view, neighbours, camera", () => {
    const before = customised().getState();
    const after = restore(roundTrip(customised()));
    expect(after.scenario).toEqual(before.scenario);
    expect(after.presetId).toBeNull();
    expect(after.draw).toEqual({ mode: "editing" });
    expect(after.zone).toEqual({ status: "known", code: "พ.5" });
    expect(after.roadName).toBe("Ratchadamri");
    expect(after.roadNote).toBe(before.roadNote);
    expect(after.view).toBe("3d");
    expect(after.neighbours).toBe("ghost");
    expect(after.camera).toEqual(CAMERA);
    expect(after.stationByUser).toBe(true);
    // Results are on screen straight away, the same as before the refresh.
    expect(after.evaluation?.status).toBe("ok");
    expect(after.evaluation).toEqual(before.evaluation);
    expect(after.lastValidInput?.plot).toEqual(before.scenario.plot);
  });

  it("restores the example with the user's changes to it", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().setRoadWidth(18);
    store.getState().setZoneOverride("ย.10");
    store.getState().setBuildingType("recommend");
    const after = restore(roundTrip(store));
    expect(after.presetId).toBe("ratchadamri");
    expect(after.scenario).toEqual(store.getState().scenario);
    expect(after.scenario.zoneOverride).toBe("ย.10");
    expect(after.evaluation).toEqual(store.getState().evaluation);
    expect(after.lastValidInput?.placeKey).toBe("ratchadamri");
  });

  it("normalizes preset zoneOverride: null to the preset zone and rejects unknown zone overrides (PK-47 Stage 9)", () => {
    const store = createAppStore(now, "ratchadamri");
    const raw = snapshot(store.getState());
    const parsedNull = parseSession(JSON.stringify({ ...raw, zoneOverride: null }));
    if (!parsedNull) throw new Error("expected valid session");
    expect(restoredState(parsedNull).scenario.zoneOverride).toBe("พ.5");

    for (const bad of ["ย.3", "__proto__", "constructor"]) {
      expect(parseSession(JSON.stringify({ ...raw, zoneOverride: bad }))).toBeNull();
    }
  });

  it("restores a plot still being drawn, with its corners", () => {
    const store = createAppStore(now);
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
    const after = restore(roundTrip(store));
    expect(after.draw).toEqual({ mode: "drawing", corners: SQUARE.slice(0, 2) });
    expect(after.view).toBe("plan");
  });

  it("a refresh while redrawing keeps the plot from before; Cancel brings it back (Stage 9)", () => {
    const store = customised();
    const before = store.getState();
    store.getState().startDrawing();
    store.getState().addCorner(SQUARE[0] as LngLat);
    // Settings changed while drawing are kept by Cancel, as without a refresh.
    store.getState().setBuildingType("office-retail");
    const saved = roundTrip(store);
    if (!saved) throw new Error("the session did not parse");
    const restored = createAppStore(now, null, restoredState(saved));
    expect(restored.getState().draw).toEqual({ mode: "drawing", corners: [SQUARE[0]] });
    expect(restored.getState().scenario.plot).toEqual([]);
    restored.getState().cancelDrawing();
    const after = restored.getState();
    expect(after.draw).toEqual({ mode: "editing" });
    expect(after.scenario).toEqual({ ...before.scenario, buildingType: "office-retail" });
    expect(after.zone).toEqual(before.zone);
    expect(after.roadName).toBe(before.roadName);
    expect(after.evaluation?.status).toBe("ok");
  });

  it("a refresh while redrawing the example keeps the example", () => {
    const store = createAppStore(now, "ratchadamri");
    store.getState().startDrawing();
    const saved = roundTrip(store);
    if (!saved) throw new Error("the session did not parse");
    const restored = createAppStore(now, null, restoredState(saved));
    restored.getState().cancelDrawing();
    expect(restored.getState().presetId).toBe("ratchadamri");
    expect(restored.getState().view).toBe("3d");
  });

  it("restores the empty start as the empty start", () => {
    const after = restore(roundTrip(createAppStore(now)));
    expect(after.scenario.plot).toEqual([]);
    expect(after.evaluation).toBeNull();
    expect(after.view).toBe("plan");
    expect(after.camera).toBeNull();
  });
});

describe("corrupted or old data is ignored (AC2)", () => {
  const good = () => snapshot(customised().getState()) as unknown as Record<string, unknown>;
  const bad = (patch: Record<string, unknown>) => JSON.stringify({ ...good(), ...patch });

  it.each([
    ["nothing saved", null],
    ["not JSON", "{oops"],
    ["JSON null", "null"],
    ["an array", "[]"],
    ["an old version", bad({ v: 0 })],
    ["a newer version", bad({ v: 2 })],
    ["an unknown field", bad({ extra: 1 })],
    [
      "a corner that is not a number",
      bad({
        plot: [
          [1, 2],
          [3, "x"],
          [5, 6],
        ],
      }),
    ],
    [
      "a corner off the globe",
      bad({
        plot: [
          [500, 2],
          [3, 4],
          [5, 6],
        ],
      }),
    ],
    ["a plot of two corners", bad({ plot: SQUARE.slice(0, 2) })],
    ["a road edge past the last corner", bad({ frontageEdge: 4 })],
    ["a removed preset", bad({ presetId: "silom-corner" })],
    ["an unknown building type", bad({ buildingType: "castle" })],
    ["an assumption out of range", bad({ assumptions: { efficiency: 7 } })],
    ["a negative road width", bad({ roadWidthM: -3 })],
    ["an unknown view", bad({ view: "street" })],
  ])("%s → empty start", (_label, raw) => {
    expect(parseSession(raw)).toBeNull();
  });

  it("a bad camera alone drops only the camera, not the plot", () => {
    const saved = parseSession(
      bad({ camera: { center: [181, 2], zoom: 16, bearing: 0, pitch: 0 } }),
    );
    expect(saved?.camera).toBeNull();
    expect(saved?.plot).toHaveLength(4);
  });

  it("a good session parses", () => {
    expect(parseSession(JSON.stringify(good()))).not.toBeNull();
  });
});

describe("autosave", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it("saves under bb:session:v1, debounced: many changes, one write", () => {
    const store = createAppStore(now, "ratchadamri");
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const session = persistSession(store, localStorage);
    for (let w = 10; w < 20; w += 1) store.getState().setRoadWidth(w);
    expect(setItem).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(SESSION_KEY).toBe("bb:session:v1");
    const restored = restore(loadSession(localStorage));
    expect(restored.scenario.roadWidthM).toBe(19);
    session.stop();
    setItem.mockRestore();
  });

  it("does not write when nothing saved has changed", () => {
    const store = createAppStore(now, "ratchadamri");
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const session = persistSession(store, localStorage);
    store.getState().setRoadWidth(20);
    vi.runAllTimers();
    store.getState().goTo([100.5, 13.7]);
    store.getState().setView("3d");
    vi.runAllTimers();
    expect(setItem).toHaveBeenCalledTimes(1);
    session.stop();
    setItem.mockRestore();
  });

  it("writes a pending change at once when the page is hidden (a refresh inside the delay)", () => {
    const store = createAppStore(now, "ratchadamri");
    const session = persistSession(store, localStorage);
    store.getState().setRoadWidth(21);
    window.dispatchEvent(new Event("pagehide"));
    expect(loadSession(localStorage)?.roadWidthM).toBe(21);
    session.stop();
  });

  it("a storage that throws (private mode, quota) never breaks the app", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    } as unknown as Storage;
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(loadSession(broken)).toBeNull();
    const store = createAppStore(now, "ratchadamri");
    const session = persistSession(store, broken);
    store.getState().setRoadWidth(22);
    expect(() => {
      vi.runAllTimers();
      session.clear();
    }).not.toThrow();
    session.stop();
    errors.mockRestore();
  });
});

describe("Start over (AC3)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it("empties the plot and every setting, and clears the saved session", () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot(customised().getState())));
    const { store, startOver, stop } = startSession(localStorage, now);
    expect(store.getState().scenario.plot).toHaveLength(4);
    startOver();
    const s = store.getState();
    expect(s.scenario.plot).toEqual([]);
    // PK-101: a first visit's default.
    expect(s.scenario.buildingType).toBe("recommend");
    expect(s.scenario.assumptions).toEqual({});
    expect(s.scenario.roadWidthM).toBeNull();
    expect(s.presetId).toBeNull();
    expect(s.evaluation).toBeNull();
    expect(s.lastValid).toBeNull();
    expect(s.view).toBe("plan");
    expect(s.neighbours).toBe("solid");
    expect(s.camera).toBeNull();
    // The map goes back to where a first visit starts.
    expect(s.viewTarget).not.toBeNull();
    vi.runAllTimers();
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    // A later change is saved again.
    store.getState().setBuildingType("condo");
    vi.runAllTimers();
    expect(loadSession(localStorage)?.buildingType).toBe("condo");
    stop();
  });

  it("boots empty from a corrupted session and leaves nothing broken behind", () => {
    localStorage.setItem(SESSION_KEY, "{not json");
    const { store, stop } = startSession(localStorage, now);
    expect(store.getState().scenario.plot).toEqual([]);
    expect(store.getState().evaluation).toBeNull();
    stop();
  });
});

describe("site data blocked (Stage 9)", () => {
  it("reading localStorage throws: no storage, and the app still starts and can Start over", () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const getter = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(browserStorage()).toBeNull();
    getter.mockRestore();
    const { store, startOver, stop } = startSession(null, now);
    store.getState().setPreset("ratchadamri");
    startOver();
    expect(store.getState().scenario.plot).toEqual([]);
    stop();
    errors.mockRestore();
  });
});

describe("booting from a share link (PK-44)", () => {
  it("a link's scenario replaces the saved session and is saved in its place", () => {
    localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot(customised().getState())));
    const shared = snapshot(createAppStore(now, "ratchadamri").getState());
    const { store, stop, restoreFailed } = startSession(localStorage, now, { saved: shared });
    expect(restoreFailed).toBe(false);
    expect(snapshot(store.getState())).toEqual(shared);
    expect(loadSession(localStorage)).toEqual(shared);
    stop();
  });

  it("a preset boot (damaged link) shows that preset and leaves the saved session alone", () => {
    const mine = JSON.stringify(snapshot(customised().getState()));
    localStorage.setItem(SESSION_KEY, mine);
    const { store, stop } = startSession(localStorage, now, { presetId: "ratchadamri" });
    expect(store.getState().presetId).toBe("ratchadamri");
    expect(store.getState().evaluation?.status).toBe("ok");
    stop();
    expect(localStorage.getItem(SESSION_KEY)).toBe(mine);
  });

  it("without storage a link still boots", () => {
    const shared = snapshot(createAppStore(now, "ratchadamri").getState());
    const { store, stop } = startSession(null, now, { saved: shared });
    expect(snapshot(store.getState())).toEqual(shared);
    stop();
  });
});

describe("the example's station answer (PK-85)", () => {
  const savedExample = (nearStation: boolean, stationByUser: boolean) => {
    const store = createAppStore(now);
    store.getState().setPreset("ratchadamri");
    const saved = roundTrip(store);
    if (!saved) throw new Error("the session did not parse");
    return { ...saved, nearStation, stationByUser };
  };

  it("a session saved before the fix (No, not set by the user) restores Yes", () => {
    expect(restore(savedExample(false, false)).scenario.nearStation).toBe(true);
  });

  it("a No the user picked on the example is kept", () => {
    const after = restore(savedExample(false, true));
    expect(after.scenario.nearStation).toBe(false);
    expect(after.stationByUser).toBe(true);
  });

  it("loading the example after answering a drawn plot's station question resets who answered", () => {
    const store = customised();
    expect(store.getState().stationByUser).toBe(true);
    store.getState().setPreset("ratchadamri");
    expect(store.getState().stationByUser).toBe(false);
    expect(store.getState().scenario.nearStation).toBe(true);
  });
});
