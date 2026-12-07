// PK-58: a saved session that passes validation but still fails to restore (an engine error at
// boot) must not crash every page load: it is dropped and the app starts empty.
import { afterEach, expect, it, vi } from "vitest";
import * as storeModule from "./store.ts";
import { SESSION_KEY, snapshot, startSession } from "./session.ts";

vi.mock("./store.ts", async (importOriginal) => {
  const real = await importOriginal<typeof storeModule>();
  return {
    ...real,
    createAppStore: vi.fn((...args: Parameters<typeof real.createAppStore>) => {
      const [frame, preset, restored] = args;
      if (restored) throw new Error("engine failed on this plot");
      return real.createAppStore(frame, preset, restored);
    }),
  };
});

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

it("a session that throws while restoring is dropped, and the app boots empty", () => {
  const now = (cb: () => void) => {
    cb();
  };
  const example = storeModule.createAppStore(now, "ratchadamri");
  localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot(example.getState())));
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { store, stop } = startSession(localStorage, now);
  expect(store.getState().scenario.plot).toEqual([]);
  expect(localStorage.getItem(SESSION_KEY)).toBeNull();
  expect(errors).toHaveBeenCalled();
  stop();
});

it("a share link that throws while restoring boots the example and keeps the saved session", () => {
  const now = (cb: () => void) => {
    cb();
  };
  const mine = JSON.stringify({ ...snapshot(storeModule.createAppStore(now).getState()) });
  localStorage.setItem(SESSION_KEY, mine);
  const shared = snapshot(storeModule.createAppStore(now, "ratchadamri").getState());
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { store, stop, restoreFailed } = startSession(localStorage, now, { saved: shared });
  expect(restoreFailed).toBe(true);
  expect(store.getState().presetId).toBe("ratchadamri");
  expect(localStorage.getItem(SESSION_KEY)).toBe(mine);
  expect(errors).toHaveBeenCalled();
  stop();
  expect(localStorage.getItem(SESSION_KEY)).toBe(mine);
});
