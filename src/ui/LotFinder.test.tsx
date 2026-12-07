// PK-64 (tests first): "Find an empty lot" (spec 002 §S10 AC2–AC4): nearest first from the map
// centre, Previous / Next, the honest label, and "Use this lot as my plot".
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VacantLoad } from "../data/loaders.ts";
import type { VacantLotCollection } from "../data/schemas.ts";
import { LOT_LABEL, lotCorners } from "../data/vacantLots.ts";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { createAppStore } from "../state/store.ts";
import { EmptyStage } from "./EmptyStage.tsx";
import { FindLotButton, LotFinderCard } from "./LotFinder.tsx";
import { createLotFinder, selectedLot } from "./lotFinder.ts";

afterEach(cleanup);

const ORIGIN: LngLat = [100.5408, 13.7453];
const ll = (p: Vec2): [number, number] => [...toLngLat(ORIGIN, p)];
const rect = (x0: number, y0: number, x1: number, y1: number) =>
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ].map((p) => ll(p as unknown as Vec2));

const LOTS: VacantLotCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { id: 1, osm: "way/11", kind: "brownfield" },
      geometry: { type: "Polygon", coordinates: [rect(300, 0, 340, 30)] },
    },
    {
      type: "Feature",
      properties: { id: 2, osm: "way/22", kind: "construction", name: "Tower site" },
      geometry: { type: "Polygon", coordinates: [rect(10, 10, 50, 40)] },
    },
    {
      type: "Feature",
      properties: { id: 3, osm: "way/33", kind: "greenfield" },
      // Crossing edges: cannot become a plot.
      geometry: {
        type: "Polygon",
        coordinates: [[ll([600, 0]), ll([640, 40]), ll([640, 0]), ll([600, 40]), ll([600, 0])]],
      },
    },
  ],
};

const loaded =
  (lots: VacantLotCollection = LOTS) =>
  () =>
    Promise.resolve<VacantLoad>({ status: "ok", lots });
const now = (cb: () => void) => {
  cb();
};

async function openFinder(load = loaded()) {
  const store = createAppStore(now);
  store.getState().setCamera({ center: ORIGIN, zoom: 16, bearing: 0, pitch: 0 });
  const finder = createLotFinder(load);
  render(
    <>
      <FindLotButton store={store} finder={finder} />
      <LotFinderCard store={store} finder={finder} />
    </>,
  );
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Find an empty lot" }));
    await Promise.resolve();
  });
  return { store, finder };
}

describe("Find an empty lot", () => {
  it("opens on the lot nearest the map centre, with the honest label (AC3, AC4)", async () => {
    const { finder } = await openFinder();
    const card = screen.getByRole("region", { name: "Empty lots" });
    expect(card.textContent).toContain("Lot 1 of 3, nearest first");
    expect(card.textContent).toContain("Tower site");
    expect(card.textContent).toContain("Construction site");
    expect(card.textContent).toContain(LOT_LABEL);
    expect(selectedLot(finder.getState())?.properties.id).toBe(2);
  });

  it("says when the lots were checked, once they carry a review date (PK-106 AC5)", async () => {
    await openFinder(loaded({ ...LOTS, verifiedAt: "2026-12-08T09:30:00.000Z" }));
    const card = screen.getByRole("region", { name: "Empty lots" });
    expect(card.textContent).toContain(
      "Checked on satellite/Street View (8 Dec 2026); confirm on site",
    );
    expect(card.textContent).not.toContain(LOT_LABEL);
  });

  it("steps through the lots with Next and Previous, wrapping round", async () => {
    const { finder } = await openFinder();
    const id = () => selectedLot(finder.getState())?.properties.id;
    fireEvent.click(screen.getByRole("button", { name: "Next lot" }));
    expect(id()).toBe(1);
    expect(screen.getByRole("region", { name: "Empty lots" }).textContent).toContain("Lot 2 of 3");
    fireEvent.click(screen.getByRole("button", { name: "Next lot" }));
    expect(id()).toBe(3);
    fireEvent.click(screen.getByRole("button", { name: "Next lot" }));
    expect(id()).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Previous lot" }));
    expect(id()).toBe(3);
  });

  it("uses the lot as the plot: its corners, ready to edit, and closes (AC2)", async () => {
    const { store, finder } = await openFinder();
    fireEvent.click(screen.getByRole("button", { name: "Use this lot as my plot" }));
    const tower = LOTS.features[1];
    if (!tower) throw new Error("fixture");
    expect(store.getState().scenario.plot).toEqual(lotCorners(tower));
    expect(store.getState().draw.mode).toBe("editing");
    expect(finder.getState().open).toBe(false);
    expect(screen.queryByRole("region", { name: "Empty lots" })).toBeNull();
  });

  it("says why a lot whose outline crosses itself cannot be used", async () => {
    const { finder } = await openFinder();
    act(() => {
      finder.getState().pick(3);
    });
    const use = screen.getByRole("button", { name: "Use this lot as my plot" });
    expect((use as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/outline crosses itself/)).toBeTruthy();
  });

  it("clicking a lot on the map opens the card on that lot, then nearest to it", async () => {
    const store = createAppStore(now);
    const finder = createLotFinder(loaded());
    render(<LotFinderCard store={store} finder={finder} />);
    await act(async () => {
      await finder.getState().ensureLoaded();
    });
    act(() => {
      finder.getState().pick(1);
    });
    expect(selectedLot(finder.getState())?.properties.id).toBe(1);
    expect(screen.getByRole("region", { name: "Empty lots" }).textContent).toContain(
      "Disused land (brownfield)",
    );
    fireEvent.click(screen.getByRole("button", { name: "Next lot" }));
    expect(selectedLot(finder.getState())?.properties.id).toBe(2);
  });

  it("says so when the lots cannot load, and Close closes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await openFinder(() => Promise.resolve<VacantLoad>({ status: "unavailable", reason: "x" }));
    expect(screen.getByText("Empty lots could not load.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close empty lots" }));
    expect(screen.queryByRole("region", { name: "Empty lots" })).toBeNull();
  });

  it("says so when no lots are mapped", async () => {
    await openFinder(loaded({ type: "FeatureCollection", features: [] }));
    expect(screen.getByText(/No possibly vacant lots are mapped/)).toBeTruthy();
  });

  it("is offered on the empty stage card too", () => {
    const store = createAppStore(now);
    const finder = createLotFinder(loaded());
    render(<EmptyStage store={store} finder={finder} />);
    expect(screen.getByRole("button", { name: "Find an empty lot" })).toBeTruthy();
  });
});

describe("focus and state (Stage 9)", () => {
  it("moves focus into the card on open, and back to a Find button on close", async () => {
    await openFinder();
    expect(document.activeElement?.textContent).toBe("Empty lots");
    fireEvent.click(screen.getByRole("button", { name: "Use this lot as my plot" }));
    expect(document.activeElement?.textContent).toBe("Find an empty lot");
  });

  it("announces the lot, not only its number", async () => {
    await openFinder();
    fireEvent.click(screen.getByRole("button", { name: "Next lot" }));
    expect(screen.getByRole("status").textContent).toBe("Lot 2 of 3: Disused land (brownfield)");
  });

  it("closed while loading stays closed", async () => {
    let resolve: (r: VacantLoad) => void = () => undefined;
    const finder = createLotFinder(
      () =>
        new Promise<VacantLoad>((r) => {
          resolve = r;
        }),
    );
    const finding = finder.getState().find(ORIGIN);
    finder.getState().close();
    resolve({ status: "ok", lots: LOTS });
    await finding;
    expect(finder.getState().open).toBe(false);
    expect(finder.getState().load).toBe("ok");
  });

  it("tries the load again after it failed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const load = vi
      .fn<() => Promise<VacantLoad>>()
      .mockResolvedValueOnce({ status: "unavailable", reason: "offline" })
      .mockResolvedValueOnce({ status: "ok", lots: LOTS });
    const finder = createLotFinder(load);
    await finder.getState().ensureLoaded();
    expect(finder.getState().load).toBe("unavailable");
    await finder.getState().ensureLoaded();
    expect(finder.getState().load).toBe("ok");
    expect(load).toHaveBeenCalledTimes(2);
  });
});
