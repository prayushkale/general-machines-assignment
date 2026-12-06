// Story 6 AC3: search a place name to move the map; a failure says so in place.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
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

it("a failed search shows the AC3 message", async () => {
  const search = vi.fn(() => Promise.reject(new Error("HTTP 429")));
  render(<PlaceSearch search={search} onPick={vi.fn()} />);
  type("Silom");
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(screen.getByText("Search unavailable, use a preset or pan the map")).toBeTruthy();
});

it("no match says so", async () => {
  render(<PlaceSearch search={() => Promise.resolve([])} onPick={vi.fn()} />);
  type("zzzzzz");
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(screen.getByText("No place found")).toBeTruthy();
});
