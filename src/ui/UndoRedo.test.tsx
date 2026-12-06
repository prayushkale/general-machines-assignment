// PK-60 AC2: Undo / Redo buttons in the Plot card, and ⌘Z / Ctrl+Z, ⇧⌘Z / Ctrl+Y (not while
// typing in a field).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { toLngLat, type LngLat } from "../domain/index.ts";
import { createAppStore, type AppStore } from "../state/store.ts";
import { PlotCard } from "./PlotCard.tsx";
import { useUndoKeys } from "./useUndoKeys.ts";

afterEach(cleanup);

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y]);
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];

function Harness({ store }: { store: AppStore }) {
  useUndoKeys(store);
  return (
    <>
      <input aria-label="Some field" />
      <input type="radio" aria-label="Some choice" />
      <input type="range" aria-label="Some slider" />
      <PlotCard store={store} search={() => Promise.resolve([])} />
    </>
  );
}

function setup(): AppStore {
  const store = createAppStore((cb) => {
    cb();
  });
  render(<Harness store={store} />);
  return store;
}

const history = () => within(screen.getByRole("group", { name: "Plot shape history" }));
const cornerCount = (store: AppStore) => {
  const { draw } = store.getState();
  return draw.mode === "drawing" ? draw.corners.length : -1;
};

function startWithTwoCorners(store: AppStore) {
  fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
  act(() => {
    store.getState().addCorner(SQUARE[0] as LngLat);
    store.getState().addCorner(SQUARE[1] as LngLat);
  });
}

describe("Undo / Redo buttons", () => {
  it("are hidden on a first visit with nothing to undo", () => {
    setup();
    expect(screen.queryByRole("group", { name: "Plot shape history" })).toBeNull();
  });

  it("undo and redo a corner; each is disabled when there is nothing to do", () => {
    const store = setup();
    startWithTwoCorners(store);
    const redo = history().getByRole("button", { name: "Redo" });
    expect(redo.hasAttribute("disabled")).toBe(true);
    fireEvent.click(history().getByRole("button", { name: "Undo" }));
    expect(cornerCount(store)).toBe(1);
    expect(history().getByRole("button", { name: "Redo" }).hasAttribute("disabled")).toBe(false);
    fireEvent.click(history().getByRole("button", { name: "Redo" }));
    expect(cornerCount(store)).toBe(2);
  });

  it("stay after Confirm, and Undo goes back to drawing", () => {
    const store = setup();
    fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
    act(() => {
      for (const c of SQUARE) store.getState().addCorner(c);
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm plot" }));
    fireEvent.click(history().getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("button", { name: "Confirm plot" })).toBeTruthy();
    expect(cornerCount(store)).toBe(4);
  });

  it("name their shortcuts for assistive tech", () => {
    const store = setup();
    startWithTwoCorners(store);
    expect(history().getByRole("button", { name: "Undo" }).getAttribute("aria-keyshortcuts")).toBe(
      "Meta+Z Control+Z",
    );
  });
});

describe("keyboard shortcuts", () => {
  it("⌘Z and Ctrl+Z undo; ⇧⌘Z, Ctrl+Shift+Z and Ctrl+Y redo", () => {
    const store = setup();
    startWithTwoCorners(store);
    fireEvent.keyDown(document.body, { key: "z", metaKey: true });
    expect(cornerCount(store)).toBe(1);
    fireEvent.keyDown(document.body, { key: "Z", metaKey: true, shiftKey: true });
    expect(cornerCount(store)).toBe(2);
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(cornerCount(store)).toBe(1);
    fireEvent.keyDown(document.body, { key: "y", ctrlKey: true });
    expect(cornerCount(store)).toBe(2);
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    fireEvent.keyDown(document.body, { key: "Z", ctrlKey: true, shiftKey: true });
    expect(cornerCount(store)).toBe(2);
  });

  it("are ignored while typing in a field", () => {
    const store = setup();
    startWithTwoCorners(store);
    const field = screen.getByRole("textbox", { name: "Some field" });
    fireEvent.keyDown(field, { key: "z", metaKey: true });
    expect(cornerCount(store)).toBe(2);
  });

  it("a plain Z (no modifier) does nothing", () => {
    const store = setup();
    startWithTwoCorners(store);
    fireEvent.keyDown(document.body, { key: "z" });
    expect(cornerCount(store)).toBe(2);
  });
});

describe("shortcuts on non-text controls (Stage 9)", () => {
  it("work while a radio button or a slider has focus", () => {
    const store = setup();
    startWithTwoCorners(store);
    fireEvent.keyDown(screen.getByRole("radio", { name: "Some choice" }), {
      key: "z",
      metaKey: true,
    });
    expect(cornerCount(store)).toBe(1);
    fireEvent.keyDown(screen.getByRole("slider", { name: "Some slider" }), {
      key: "y",
      ctrlKey: true,
    });
    expect(cornerCount(store)).toBe(2);
  });
});
