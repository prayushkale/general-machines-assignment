// S15 AC2: when the sounds play and when the celebration fires.
import { describe, expect, it } from "vitest";
import { FLOOR_DROP_MS, floorStart } from "../map/cinematic.ts";
import type { ChecklistItem, Design } from "../domain/index.ts";
import { createAppStore, type AppState, type OkEvaluation } from "../state/store.ts";
import {
  celebrationKey,
  cornerAdded,
  floorCount,
  selectedFails,
  thunkTimes,
  MAX_THUNKS,
} from "./juice.ts";

const sync = (cb: () => void) => {
  cb();
};

describe("thunkTimes", () => {
  it("is one thunk per floor as it lands, for a short building", () => {
    expect(thunkTimes(3)).toEqual([0, 1, 2].map((i) => floorStart(i, 3) + FLOOR_DROP_MS));
  });

  it("caps a tall building's thunks, always keeping the top floor's landing", () => {
    const times = thunkTimes(40);
    expect(times.length).toBeLessThanOrEqual(MAX_THUNKS);
    expect(times.at(-1)).toBe(floorStart(39, 40) + FLOOR_DROP_MS);
    for (let i = 1; i < times.length; i++) {
      expect((times[i] ?? 0) - (times[i - 1] ?? 0)).toBeGreaterThanOrEqual(60);
    }
  });

  it("is nothing for no floors", () => {
    expect(thunkTimes(0)).toEqual([]);
  });
});

describe("floorCount", () => {
  it("counts the levels the 3D build stacks (basements included)", () => {
    expect(floorCount({ floors: [{ level: -1 }, { level: 0 }, { level: 0 }, { level: 1 }] })).toBe(
      3,
    );
  });
});

describe("cornerAdded", () => {
  it("is true only when a drawing gains a corner", () => {
    const store = createAppStore(sync);
    store.getState().startDrawing();
    const prev = store.getState();
    store.getState().addCorner([100.54, 13.745]);
    expect(cornerAdded(prev, store.getState())).toBe(true);
    expect(cornerAdded(store.getState(), store.getState())).toBe(false);
    const before = store.getState();
    store.getState().cancelDrawing();
    expect(cornerAdded(before, store.getState())).toBe(false);
  });
});

/** The ratchadamri example with every design's checklist forced to `verdicts`. */
function withVerdicts(verdicts: ChecklistItem["verdict"][], feasible = true): AppState {
  const s = createAppStore(sync, "ratchadamri").getState();
  if (!s.lastValid) throw new Error("expected an evaluation");
  const force = (d: Design): Design => {
    const [first] = d.checklist;
    if (!first) throw new Error("expected a checklist");
    return {
      ...d,
      feasible,
      checklist: verdicts.map((verdict) => ({ ...first, verdict })),
    };
  };
  const [a, b, c] = s.lastValid.designs;
  const lastValid: OkEvaluation = { ...s.lastValid, designs: [force(a), force(b), force(c)] };
  return { ...s, lastValid, evaluation: lastValid };
}

describe("celebrationKey", () => {
  it("names the place and design when every rule the selected design is checked on passes", () => {
    const key = celebrationKey(withVerdicts(["pass", "pass", "to-settle", "checked-later"]));
    expect(key).toMatch(/ratchadamri/);
  });

  it("is null when any rule fails, or the design does not work", () => {
    expect(celebrationKey(withVerdicts(["pass", "fail"]))).toBeNull();
    expect(celebrationKey(withVerdicts(["pass"], false))).toBeNull();
  });

  it("is null with no plot, or while the input is invalid (the result is out of date)", () => {
    expect(celebrationKey(createAppStore(sync).getState())).toBeNull();
    const s = withVerdicts(["pass"]);
    expect(celebrationKey({ ...s, evaluation: { status: "invalid", issues: [] } })).toBeNull();
  });

  it("changes with the selected design", () => {
    const s = withVerdicts(["pass"]);
    const other = s.scenario.selectedDesign === "slab" ? "stepped" : "slab";
    const moved = { ...s, scenario: { ...s.scenario, selectedDesign: other } } as AppState;
    expect(celebrationKey(moved)).not.toBe(celebrationKey(s));
  });
});

describe("selectedFails", () => {
  it("is true only for a valid result whose selected design fails", () => {
    expect(selectedFails(withVerdicts(["pass", "fail"]))).toBe(true);
    expect(selectedFails(withVerdicts(["pass"], false))).toBe(true);
    expect(selectedFails(withVerdicts(["pass", "to-settle"]))).toBe(false);
    const s = withVerdicts(["fail"]);
    expect(selectedFails({ ...s, evaluation: { status: "invalid", issues: [] } })).toBe(false);
  });
});
