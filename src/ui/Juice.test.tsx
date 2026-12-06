// S15 AC2: the corner click, the floor-landing thunks and the "every rule passes" celebration.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sfx } from "../audio/sfx.ts";
import { buildProgress, emitBuildReady } from "../state/build.ts";
import type { Design } from "../domain/index.ts";
import { createAppStore, type AppStore, type OkEvaluation } from "../state/store.ts";
import { Juice } from "./Juice.tsx";
import { thunkTimes } from "./juice.ts";

const sync = (cb: () => void) => {
  cb();
};

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  act(() => {
    buildProgress.set({ playing: false, totals: 1 });
  });
  vi.useRealTimers();
});

function fakeSfx() {
  return { click: vi.fn(), thunk: vi.fn(), chime: vi.fn() } satisfies Sfx;
}

function mount(store: AppStore) {
  const sfx = fakeSfx();
  render(<Juice store={store} sfx={sfx} />);
  return sfx;
}

/** Makes every design on the current place pass (or fail) every rule it is checked on. */
function setVerdicts(store: AppStore, verdict: "pass" | "fail") {
  const s = store.getState();
  if (!s.lastValid) throw new Error("expected an evaluation");
  const force = (d: Design): Design => ({
    ...d,
    feasible: true,
    checklist: d.checklist.map((i) => ({ ...i, verdict })),
  });
  const [a, b, c] = s.lastValid.designs;
  const lastValid: OkEvaluation = { ...s.lastValid, designs: [force(a), force(b), force(c)] };
  store.setState({ lastValid, evaluation: lastValid });
}

describe("Juice: sounds", () => {
  it("clicks for each corner placed", () => {
    const store = createAppStore(sync);
    const sfx = mount(store);
    act(() => {
      store.getState().startDrawing();
      store.getState().addCorner([100.54, 13.745]);
      store.getState().addCorner([100.5405, 13.745]);
    });
    expect(sfx.click).toHaveBeenCalledTimes(2);
  });

  it("thunks as the floors land while the build plays, and stops if it is skipped", () => {
    const store = createAppStore(sync, "ratchadamri");
    const sfx = mount(store);
    act(() => {
      buildProgress.set({ playing: true, totals: 0 });
    });
    const times = thunkTimes(
      new Set(
        store
          .getState()
          .lastValid?.designs.find((d) => d.typology === store.getState().scenario.selectedDesign)
          ?.floors.map((f) => f.level),
      ).size,
    );
    expect(times.length).toBeGreaterThan(1);
    act(() => {
      vi.advanceTimersByTime(times[0] ?? 0);
    });
    expect(sfx.thunk).toHaveBeenCalledTimes(1);
    act(() => {
      buildProgress.set({ playing: false, totals: 1 });
      vi.advanceTimersByTime(10_000);
    });
    expect(sfx.thunk).toHaveBeenCalledTimes(1);
  });

  it("stays quiet while the tab is hidden (the build itself pauses there)", () => {
    const store = createAppStore(sync, "ratchadamri");
    const sfx = mount(store);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => {
      buildProgress.set({ playing: true, totals: 0 });
      vi.advanceTimersByTime(10_000);
    });
    expect(sfx.thunk).not.toHaveBeenCalled();
    hidden.mockRestore();
  });
});

describe("Juice: celebration", () => {
  it("celebrates once a build lands with every rule passing, then clears", () => {
    const store = createAppStore(sync);
    const sfx = mount(store);
    act(() => {
      store.getState().setPreset("ratchadamri");
      setVerdicts(store, "pass");
    });
    // Not before the building has been built.
    expect(screen.queryByText("Every rule passes")).toBeNull();
    act(() => {
      emitBuildReady({ key: store.getState().lastValidInput?.placeKey ?? "" });
    });
    expect(screen.getByText("Every rule passes")).toBeTruthy();
    expect(screen.getByRole("status", { name: "Celebration" }).textContent).toContain(
      "Every rule passes",
    );
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.queryByText("Every rule passes")).toBeNull();
    // The same result landing again is not celebrated twice.
    act(() => {
      emitBuildReady({ key: store.getState().lastValidInput?.placeKey ?? "" });
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
  });

  it("does not celebrate a failing design, but does once its fails are fixed", () => {
    const store = createAppStore(sync, "ratchadamri");
    const sfx = mount(store);
    act(() => {
      setVerdicts(store, "fail");
      emitBuildReady({ key: store.getState().lastValidInput?.placeKey ?? "" });
    });
    expect(sfx.chime).not.toHaveBeenCalled();
    act(() => {
      setVerdicts(store, "pass");
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Every rule passes")).toBeTruthy();
  });

  it("does not celebrate again when the input is briefly invalid (retyping the road width)", () => {
    const store = createAppStore(sync, "ratchadamri");
    const sfx = mount(store);
    act(() => {
      setVerdicts(store, "fail");
      setVerdicts(store, "pass");
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    const valid = store.getState().evaluation;
    act(() => {
      store.setState({ evaluation: { status: "invalid", issues: [] } });
      store.setState({ evaluation: valid });
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
  });

  it("celebrates each passing design once per place (A, B, A again: two)", () => {
    const store = createAppStore(sync, "ratchadamri");
    const sfx = mount(store);
    act(() => {
      setVerdicts(store, "fail");
      setVerdicts(store, "pass");
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    const first = store.getState().scenario.selectedDesign;
    const other = first === "slab" ? "stepped" : "slab";
    act(() => {
      store.getState().setSelectedDesign(other);
    });
    expect(sfx.chime).toHaveBeenCalledTimes(2);
    act(() => {
      store.getState().setSelectedDesign(first);
    });
    expect(sfx.chime).toHaveBeenCalledTimes(2);
  });

  it("Draw then Cancel brings the same result back: no celebration, before or after the replay", () => {
    const store = createAppStore(sync, "ratchadamri");
    const sfx = mount(store);
    act(() => {
      setVerdicts(store, "fail");
      setVerdicts(store, "pass");
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    act(() => {
      store.getState().startDrawing();
      store.getState().cancelDrawing();
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    act(() => {
      emitBuildReady({ key: store.getState().lastValidInput?.placeKey ?? "" });
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
  });

  it("Start over, then the same example again: not celebrated twice, never before its build", () => {
    const store = createAppStore(sync);
    const sfx = mount(store);
    const land = () => {
      emitBuildReady({ key: store.getState().lastValidInput?.placeKey ?? "" });
    };
    act(() => {
      store.getState().setPreset("ratchadamri");
      setVerdicts(store, "pass");
      land();
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    act(() => {
      store.getState().startOver();
      store.getState().setPreset("ratchadamri");
      setVerdicts(store, "pass");
    });
    expect(sfx.chime).toHaveBeenCalledTimes(1);
    act(land);
    expect(sfx.chime).toHaveBeenCalledTimes(1);
  });

  it("does not celebrate a restored result on load", () => {
    const store = createAppStore(sync, "ratchadamri");
    setVerdicts(store, "pass");
    const sfx = mount(store);
    act(() => {
      emitBuildReady({ key: store.getState().lastValidInput?.placeKey ?? "" });
    });
    expect(sfx.chime).not.toHaveBeenCalled();
  });
});
