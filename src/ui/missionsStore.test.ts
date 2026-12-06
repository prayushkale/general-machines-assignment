// S15 AC1: the first-use step tracker ("missions"): find a lot → draw it → choose a type → watch
// it build; dismissible; progress persisted.
import { afterEach, describe, expect, it } from "vitest";
import { createAppStore } from "../state/store.ts";
import {
  MISSIONS,
  MISSIONS_KEY,
  createMissions,
  missionsFromFinder,
  missionsFromStore,
} from "./missions.ts";

afterEach(() => {
  localStorage.clear();
});

const sync = (cb: () => void) => {
  cb();
};

describe("MISSIONS", () => {
  it("are the four first-use steps, in order", () => {
    expect(MISSIONS.map((m) => m.label)).toEqual([
      "Find a lot",
      "Draw it",
      "Choose a type",
      "Watch it build",
    ]);
  });
});

describe("createMissions", () => {
  it("starts with nothing done and not dismissed", () => {
    const m = createMissions(localStorage);
    expect(m.get()).toEqual({ done: [], dismissed: false });
  });

  it("completes steps once each and tells subscribers", () => {
    const m = createMissions(localStorage);
    let calls = 0;
    m.subscribe(() => (calls += 1));
    m.complete("draw");
    m.complete("draw");
    m.complete("find");
    expect(m.get().done).toEqual(["find", "draw"]);
    expect(calls).toBe(2);
  });

  it("persists progress and dismissal across visits", () => {
    const a = createMissions(localStorage);
    a.complete("find");
    a.complete("build");
    a.dismiss();
    const b = createMissions(localStorage);
    expect(b.get()).toEqual({ done: ["find", "build"], dismissed: true });
  });

  it("ignores a corrupt or foreign saved value", () => {
    localStorage.setItem(MISSIONS_KEY, "{not json");
    expect(createMissions(localStorage).get()).toEqual({ done: [], dismissed: false });
    localStorage.setItem(MISSIONS_KEY, JSON.stringify({ done: ["find", "fly"], dismissed: "yes" }));
    expect(createMissions(localStorage).get()).toEqual({ done: ["find"], dismissed: false });
  });

  it("keeps working for the visit when storage throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const m = createMissions(broken);
    m.complete("find");
    expect(m.get().done).toEqual(["find"]);
  });
});

describe("missionsFromStore", () => {
  it("an example (preset) or a searched place is finding a lot", () => {
    const store = createAppStore(sync);
    const before = store.getState();
    store.getState().setPreset("ratchadamri");
    expect(missionsFromStore(before, store.getState())).toContain("find");
    const searched = createAppStore(sync);
    const prev = searched.getState();
    searched.getState().goTo([100.56, 13.73]);
    expect(missionsFromStore(prev, searched.getState())).toEqual(["find"]);
  });

  it("Start over flies home but finds nothing", () => {
    const store = createAppStore(sync, "ratchadamri");
    const prev = store.getState();
    store.getState().startOver();
    expect(missionsFromStore(prev, store.getState())).toEqual([]);
  });

  it("a confirmed drawing is drawing it; corners alone are not", () => {
    const store = createAppStore(sync);
    store.getState().startDrawing();
    const corners: [number, number][] = [
      [100.54, 13.745],
      [100.5405, 13.745],
      [100.5405, 13.7455],
    ];
    let prev = store.getState();
    for (const c of corners) {
      store.getState().addCorner(c);
      expect(missionsFromStore(prev, store.getState())).not.toContain("draw");
      prev = store.getState();
    }
    store.getState().confirmDrawing();
    expect(missionsFromStore(prev, store.getState())).toContain("draw");
  });

  it("adopting a found lot as the plot is drawing it", () => {
    const store = createAppStore(sync, "ratchadamri");
    const seen = new Set<string>();
    const off = store.subscribe((next, prev) => {
      for (const id of missionsFromStore(prev, next)) seen.add(id);
    });
    store.getState().adoptPlot([
      [100.54, 13.745],
      [100.5405, 13.745],
      [100.5405, 13.7455],
      [100.54, 13.7455],
    ]);
    off();
    expect(seen.has("draw")).toBe(true);
  });

  it("changing the building type or the selected design is choosing a type", () => {
    const store = createAppStore(sync, "ratchadamri");
    let prev = store.getState();
    store.getState().setBuildingType("office-retail");
    expect(missionsFromStore(prev, store.getState())).toEqual(["type"]);
    prev = store.getState();
    const other = prev.scenario.selectedDesign === "slab" ? "stepped" : "slab";
    store.getState().setSelectedDesign(other);
    expect(missionsFromStore(prev, store.getState())).toEqual(["type"]);
  });

  it("an unrelated change completes nothing", () => {
    const store = createAppStore(sync, "ratchadamri");
    const prev = store.getState();
    store.getState().setShowRemoved(!prev.scenario.showRemoved);
    expect(missionsFromStore(prev, store.getState())).toEqual([]);
  });
});

describe("missionsFromFinder", () => {
  it("opening 'Find an empty lot' is finding a lot", () => {
    expect(missionsFromFinder({ open: false }, { open: true })).toEqual(["find"]);
    expect(missionsFromFinder({ open: true }, { open: true })).toEqual([]);
    expect(missionsFromFinder({ open: true }, { open: false })).toEqual([]);
  });
});
