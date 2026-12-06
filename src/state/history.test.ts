// PK-60 AC1, AC4: the undo / redo history reducer (pure, no store).
import { describe, expect, it } from "vitest";
import { EMPTY_HISTORY, MAX_HISTORY, record, redo, undo, type History } from "./history.ts";

/** The result, failing the test when there is none. */
function must<T>(x: T | null): T {
  if (x === null) throw new Error("expected a step");
  return x;
}

describe("history reducer", () => {
  it("starts empty: nothing to undo or redo", () => {
    expect(EMPTY_HISTORY).toEqual({ past: [], future: [] });
    expect(undo(EMPTY_HISTORY, "now")).toBeNull();
    expect(redo(EMPTY_HISTORY, "now")).toBeNull();
  });

  it("undo returns the last recorded state and keeps the current one for redo", () => {
    let h: History<string> = record(EMPTY_HISTORY, "a");
    h = record(h, "b");
    const back = undo(h, "c");
    expect(back?.state).toBe("b");
    expect(back?.history).toEqual({ past: ["a"], future: ["c"] });
    const again = undo(must(back).history, "b");
    expect(again?.state).toBe("a");
    const fwd = redo(must(again).history, "a");
    expect(fwd?.state).toBe("b");
    expect(fwd?.history).toEqual({ past: ["a"], future: ["c"] });
  });

  it("a new step clears the redo stack", () => {
    const h: History<string> = record(EMPTY_HISTORY, "a");
    const back = undo(h, "b");
    expect(back?.history.future).toEqual(["b"]);
    expect(record(must(back).history, "a2")).toEqual({ past: ["a2"], future: [] });
  });

  it(`keeps at most ${String(MAX_HISTORY)} steps, dropping the oldest`, () => {
    expect(MAX_HISTORY).toBe(50);
    let h: History<number> = EMPTY_HISTORY;
    for (let i = 0; i < 60; i++) h = record(h, i);
    expect(h.past).toHaveLength(50);
    expect(h.past[0]).toBe(10);
    expect(h.past.at(-1)).toBe(59);
  });

  it("does not mutate the history it is given", () => {
    const h: History<string> = record(EMPTY_HISTORY, "a");
    const frozen: History<string> = Object.freeze({
      past: Object.freeze([...h.past]),
      future: Object.freeze([] as string[]),
    });
    expect(() => record(frozen, "b")).not.toThrow();
    expect(() => undo(frozen, "b")).not.toThrow();
    expect(frozen.past).toEqual(["a"]);
  });
});
