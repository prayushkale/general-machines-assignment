// Story 6 AC3: search a place name to move the map; a failure says so in place.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Place } from "../data/photon.ts";
import { PlaceSearch } from "./PlaceSearch.tsx";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const SILOM: Place = { label: "Silom", detail: "Bangkok", lngLat: [100.53, 13.72] };

function type(text: string) {
  fireEvent.change(screen.getByRole("combobox", { name: "Search a place" }), {
    target: { value: text },
  });
}

it("waits 300 ms and 3 characters before searching, then moves the map to the pick", async () => {
  const search = vi.fn<(query: string, signal: AbortSignal) => Promise<Place[]>>(() =>
    Promise.resolve([SILOM]),
  );
  const onPick = vi.fn();
  render(<PlaceSearch search={search} onPick={onPick} />);
  type("Si");
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(search).not.toHaveBeenCalled();
  type("Sil");
  type("Silo");
  type("Silom");
  await act(() => vi.advanceTimersByTimeAsync(299));
  expect(search).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(search).toHaveBeenCalledTimes(1);
  expect(search.mock.calls[0]?.[0]).toBe("Silom");
  fireEvent.click(screen.getByRole("option", { name: /Silom/ }));
  expect(onPick).toHaveBeenCalledWith(SILOM);
});

describe("keyboard (combobox pattern, Stage 8 defect D3)", () => {
  const PATONG: Place = { label: "Patong", detail: "Phuket", lngLat: [98.3, 7.9] };
  const input = () => screen.getByRole("combobox", { name: "Search a place" });

  async function open(onPick = vi.fn()) {
    render(<PlaceSearch search={() => Promise.resolve([SILOM, PATONG])} onPick={onPick} />);
    type("Silom");
    await act(() => vi.advanceTimersByTimeAsync(300));
    return onPick;
  }

  it("↓ and ↑ move the highlighted option, kept on the input by aria-activedescendant", async () => {
    await open();
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    const [first, second] = screen.getAllByRole("option");
    expect(input().getAttribute("aria-activedescendant")).toBe(first?.id);
    expect(first?.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    expect(input().getAttribute("aria-activedescendant")).toBe(second?.id);
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    expect(input().getAttribute("aria-activedescendant")).toBe(first?.id);
    fireEvent.keyDown(input(), { key: "ArrowUp" });
    expect(input().getAttribute("aria-activedescendant")).toBe(second?.id);
  });

  it("Enter picks the highlighted option and closes the list", async () => {
    const onPick = await open();
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(onPick).toHaveBeenCalledWith(PATONG);
    expect(input().getAttribute("aria-expanded")).toBe("false");
  });

  it("Escape closes the list without picking", async () => {
    const onPick = await open();
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    fireEvent.keyDown(input(), { key: "Escape" });
    expect(input().getAttribute("aria-expanded")).toBe("false");
    expect(onPick).not.toHaveBeenCalled();
  });
});

it("a failed search shows the AC3 message", async () => {
  const search = vi.fn(() => Promise.reject(new Error("HTTP 429")));
  render(<PlaceSearch search={search} onPick={vi.fn()} />);
  type("Silom");
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(screen.getByText("Search unavailable, try the example or pan the map")).toBeTruthy();
});

it("no match says so", async () => {
  render(<PlaceSearch search={() => Promise.resolve([])} onPick={vi.fn()} />);
  type("zzzzzz");
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(screen.getByText("No place found")).toBeTruthy();
});

describe("Stage 9 (C1, C3, E3, nits)", () => {
  const PATONG: Place = { label: "Patong", detail: "Phuket", lngLat: [98.3, 7.9] };
  const input = () => screen.getByRole("combobox", { name: "Search a place" });

  it("one status line is always there and its text changes (C3)", async () => {
    let finish: (places: Place[]) => void = () => undefined;
    render(
      <PlaceSearch
        search={() =>
          new Promise<Place[]>((resolve) => {
            finish = resolve;
          })
        }
        onPick={vi.fn()}
      />,
    );
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("");
    type("Silom");
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe("Searching…");
    await act(async () => {
      finish([SILOM, PATONG]);
      await Promise.resolve();
    });
    expect(status.textContent).toBe("2 places");
  });

  it("typing again hides the old results until the new ones arrive: Enter picks nothing (C1)", async () => {
    const onPick = vi.fn();
    render(<PlaceSearch search={() => Promise.resolve([SILOM, PATONG])} onPick={onPick} />);
    type("Silom");
    await act(() => vi.advanceTimersByTimeAsync(300));
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    type("Silom R");
    expect(input().getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(onPick).not.toHaveBeenCalled();
  });

  it("Enter with nothing highlighted picks the first result", async () => {
    const onPick = vi.fn();
    render(<PlaceSearch search={() => Promise.resolve([SILOM, PATONG])} onPick={onPick} />);
    type("Silom");
    await act(() => vi.advanceTimersByTimeAsync(300));
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(onPick).toHaveBeenCalledWith(SILOM);
  });

  it("a slow first answer arriving after the second is dropped (E3)", async () => {
    const pending: { resolve: (p: Place[]) => void; signal: AbortSignal }[] = [];
    render(
      <PlaceSearch
        search={(_q, signal) =>
          new Promise<Place[]>((resolve) => {
            pending.push({ resolve, signal });
          })
        }
        onPick={vi.fn()}
      />,
    );
    type("Silom");
    await act(() => vi.advanceTimersByTimeAsync(300));
    type("Patong");
    await act(() => vi.advanceTimersByTimeAsync(300));
    const [first, second] = pending;
    expect(first?.signal.aborted).toBe(true);
    await act(async () => {
      second?.resolve([PATONG]);
      await Promise.resolve();
    });
    await act(async () => {
      first?.resolve([SILOM]);
      await Promise.resolve();
    });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Patong Phuket"]);
  });

  it("says who runs the search (privacy note)", () => {
    render(<PlaceSearch search={() => Promise.resolve([])} onPick={vi.fn()} />);
    expect(screen.getByText("Search by Photon (komoot)")).toBeTruthy();
  });

  it("logs a failure with context", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<PlaceSearch search={() => Promise.reject(new Error("HTTP 429"))} onPick={vi.fn()} />);
    type("Silom");
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("[place search]"),
      expect.any(Error),
    );
    error.mockRestore();
  });
});
