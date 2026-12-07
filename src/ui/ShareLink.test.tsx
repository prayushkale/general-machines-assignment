// PK-44: "Copy link" in the top bar copies the scenario's URL and says "Copied"; a damaged link
// shows the LINK_UNREADABLE toast (DESIGN §8 Shared link, Error).
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LINK_UNREADABLE } from "../state/urlSync.ts";
import { LinkNotice, ShareLink } from "./ShareLink.tsx";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("copies the link and confirms with a short Copied", async () => {
  vi.useFakeTimers();
  const copy = vi.fn(() => Promise.resolve());
  render(<ShareLink link={() => "https://x.test/#s=abc"} copy={copy} />);
  const button = screen.getByRole("button", { name: "Copy link" });
  await act(async () => {
    fireEvent.click(button);
    await Promise.resolve();
  });
  expect(copy).toHaveBeenCalledWith("https://x.test/#s=abc");
  expect(button.textContent).toBe("Copied");
  expect(screen.getByRole("status").textContent).toBe("Link copied");
  act(() => {
    vi.advanceTimersByTime(2000);
  });
  expect(button.textContent).toBe("Copy link");
});

it("says so when the clipboard refuses, and points at the address bar", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const copy = vi.fn(() => Promise.reject(new Error("denied")));
  render(<ShareLink link={() => "https://x.test/#s=abc"} copy={copy} />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await Promise.resolve();
  });
  expect(screen.getByRole("button").textContent).toBe("Copy failed");
  expect(screen.getByRole("status").textContent).toBe(
    "Could not copy. The link is in the address bar.",
  );
});

it("says Copy failed when there is no clipboard at all (copy throws at once)", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const copy = vi.fn(() => {
    throw new TypeError("navigator.clipboard is undefined");
  });
  render(<ShareLink link={() => "https://x.test/#s=abc"} copy={copy} />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(screen.getByRole("button").textContent).toBe("Copy failed");
});

it("is disabled with no plot to share", () => {
  render(<ShareLink link={() => ""} disabled />);
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Copy link" }).disabled).toBe(true);
});

it("the damaged-link toast says what happened and can be dismissed", () => {
  const onClose = vi.fn();
  render(<LinkNotice message={LINK_UNREADABLE} onClose={onClose} />);
  expect(screen.getByRole("alert").textContent).toContain(
    "This link could not be read. Showing the Ratchadamri example instead.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(onClose).toHaveBeenCalled();
});
