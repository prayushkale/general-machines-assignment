// PK-66 AC2: while walking at street level, WASD / arrows walk and turn, Esc or a button exits,
// and on-screen buttons do the same for touch.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WalkPad } from "./WalkPad.tsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function setup() {
  const onHold = vi.fn();
  const onExit = vi.fn();
  const view = render(<WalkPad onHold={onHold} onExit={onExit} />);
  return { onHold, onExit, ...view };
}

describe("WalkPad", () => {
  it("offers walk, turn and exit buttons, with Exit focused", () => {
    setup();
    const pad = screen.getByRole("group", { name: "Street level controls" });
    for (const name of ["Walk forward", "Walk back", "Turn left", "Turn right"]) {
      expect(pad.querySelector(`button[aria-label="${name}"]`)).not.toBeNull();
    }
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Exit street level" }));
  });

  it("WASD and arrows hold and release a control", () => {
    const { onHold } = setup();
    fireEvent.keyDown(window, { code: "KeyW" });
    expect(onHold).toHaveBeenLastCalledWith("forward", true);
    fireEvent.keyUp(window, { code: "KeyW" });
    expect(onHold).toHaveBeenLastCalledWith("forward", false);
    const arrow = fireEvent.keyDown(window, { code: "ArrowLeft", key: "ArrowLeft" });
    // The page does not scroll under the arrows.
    expect(arrow).toBe(false);
    expect(onHold).toHaveBeenLastCalledWith("left", true);
  });

  it("Shift holds sprint (PK-103 AC1)", () => {
    const { onHold } = setup();
    fireEvent.keyDown(window, { code: "ShiftLeft", key: "Shift", shiftKey: true });
    expect(onHold).toHaveBeenLastCalledWith("sprint", true);
    fireEvent.keyUp(window, { code: "ShiftLeft", key: "Shift" });
    expect(onHold).toHaveBeenLastCalledWith("sprint", false);
  });

  it("a walk key with Shift already down sprints too (PK-103)", () => {
    const { onHold } = setup();
    fireEvent.keyDown(window, { code: "KeyW", shiftKey: true });
    expect(onHold).toHaveBeenCalledWith("forward", true);
    expect(onHold).toHaveBeenLastCalledWith("sprint", true);
    // Shift let go while walking: the next key repeat walks on at the normal speed.
    fireEvent.keyDown(window, { code: "KeyW", shiftKey: false });
    expect(onHold).toHaveBeenLastCalledWith("sprint", false);
  });

  it("look up and look down without dragging: buttons and R / F (PK-103, WCAG 2.5.7)", () => {
    const { onHold } = setup();
    const up = screen.getByRole("button", { name: "Look up" });
    fireEvent.pointerDown(up, { pointerId: 1 });
    expect(onHold).toHaveBeenLastCalledWith("lookUp", true);
    fireEvent.pointerUp(up, { pointerId: 1 });
    expect(onHold).toHaveBeenLastCalledWith("lookUp", false);
    expect(screen.getByRole("button", { name: "Look down" })).toBeDefined();
    fireEvent.keyDown(window, { code: "KeyF" });
    expect(onHold).toHaveBeenLastCalledWith("lookDown", true);
  });

  it("the hints say drag to look around and Shift to go faster (PK-103 AC4)", () => {
    setup();
    const pad = screen.getByRole("group", { name: "Street level controls" });
    expect(pad.textContent).toMatch(/drag to look/i);
    expect(pad.textContent).toMatch(/Shift/);
    expect(pad.textContent).toMatch(/R \/ F/);
    expect(pad.textContent).toMatch(/Esc to exit/);
  });

  it("Esc exits", () => {
    const { onExit } = setup();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("the Exit button exits", () => {
    const { onExit } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Exit street level" }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("ignores keys typed into a field or with a modifier", () => {
    const { onHold } = setup();
    const input = document.createElement("input");
    document.body.append(input);
    fireEvent.keyDown(input, { code: "KeyW" });
    fireEvent.keyDown(window, { code: "KeyW", ctrlKey: true });
    expect(onHold).not.toHaveBeenCalled();
    input.remove();
  });

  it("leaves the keys to a drawer open over the page", () => {
    const { onHold, onExit } = setup();
    const drawer = document.createElement("div");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    document.body.append(drawer);
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    fireEvent.keyDown(window, { code: "KeyW" });
    expect(onExit).not.toHaveBeenCalled();
    expect(onHold).not.toHaveBeenCalled();
    drawer.remove();
  });

  it("a held on-screen button walks until it is released (touch)", () => {
    const { onHold } = setup();
    const forward = screen.getByRole("button", { name: "Walk forward" });
    fireEvent.pointerDown(forward, { pointerId: 1 });
    expect(onHold).toHaveBeenLastCalledWith("forward", true);
    fireEvent.pointerUp(forward, { pointerId: 1 });
    expect(onHold).toHaveBeenLastCalledWith("forward", false);
  });

  it("a keyboard press on an on-screen button takes a short step", () => {
    vi.useFakeTimers();
    const { onHold } = setup();
    // A keyboard "click" has detail 0.
    fireEvent.click(screen.getByRole("button", { name: "Turn right" }), { detail: 0 });
    expect(onHold).toHaveBeenLastCalledWith("right", true);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onHold).toHaveBeenLastCalledWith("right", false);
  });

  it("releases everything held when the window loses focus or the pad closes", () => {
    const { onHold, unmount } = setup();
    fireEvent.keyDown(window, { code: "KeyD" });
    fireEvent.blur(window);
    expect(onHold).toHaveBeenLastCalledWith("right", false);
    fireEvent.keyDown(window, { code: "KeyS" });
    onHold.mockClear();
    unmount();
    expect(onHold).toHaveBeenCalledWith("back", false);
  });
});
