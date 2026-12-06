// PK-58 AC3: "Start over" asks inline (no window.confirm), then clears the session.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { StartOver } from "./StartOver.tsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("asks inline before clearing, never with window.confirm", () => {
  const confirm = vi.spyOn(window, "confirm");
  const onStartOver = vi.fn();
  render(<StartOver onStartOver={onStartOver} />);
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  expect(onStartOver).not.toHaveBeenCalled();
  const ask = screen.getByRole("group", { name: "Start over?" });
  expect(ask.textContent).toContain("Clear the plot and every setting?");
  // The safe answer has focus, so a stray Enter keeps the work.
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Keep" }));
  fireEvent.click(screen.getByRole("button", { name: "Clear everything" }));
  expect(onStartOver).toHaveBeenCalledTimes(1);
  expect(confirm).not.toHaveBeenCalled();
  expect(screen.queryByRole("group", { name: "Start over?" })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Start over" }));
});

it("Keep and Escape leave everything as it was", () => {
  const onStartOver = vi.fn();
  render(<StartOver onStartOver={onStartOver} />);
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  fireEvent.click(screen.getByRole("button", { name: "Keep" }));
  expect(screen.queryByRole("group", { name: "Start over?" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Start over" }));
  fireEvent.keyDown(screen.getByRole("group", { name: "Start over?" }), { key: "Escape" });
  expect(screen.queryByRole("group", { name: "Start over?" })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Start over" }));
  expect(onStartOver).not.toHaveBeenCalled();
});

it("does not take focus when the page loads", () => {
  render(<StartOver onStartOver={vi.fn()} />);
  expect(document.activeElement).toBe(document.body);
});
