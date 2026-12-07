// PK-106 (spec 004 §S7, tests first): the Empty-Lots Review panel. One lot at a time with the
// Google preview beside the controls (AC2), Free / Not free / Skip / Undo by button and by key,
// counts and the quick filter, saved at once (AC3), and the export of the Free lots (AC4).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { VacantLoad } from "../data/loaders.ts";
import type { VacantLotCollection } from "../data/schemas.ts";
import type { VacantLot } from "../data/vacantLots.ts";
import { LotReview } from "./LotReview.tsx";
import { createLotFinder } from "./lotFinder.ts";
import { REVIEW_KEY } from "./lotReview.ts";

afterEach(cleanup);

const square = [
  [100.54, 13.74],
  [100.541, 13.74],
  [100.541, 13.741],
  [100.54, 13.741],
  [100.54, 13.74],
] as [number, number][];

const LOTS: VacantLotCollection = {
  type: "FeatureCollection",
  features: [1, 2, 3, 4].map((id) => ({
    type: "Feature" as const,
    properties: {
      id,
      osm: `way/${String(10 * id)}`,
      kind: "brownfield" as const,
      ...(id === 2 ? { name: "Tower site" } : {}),
    },
    geometry: { type: "Polygon" as const, coordinates: [square] },
  })),
};

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => {
      m.clear();
    },
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => {
      m.delete(k);
    },
    setItem: (k, val) => {
      m.set(k, val);
    },
  };
}

async function mount({
  apiKey = null,
  storage = memoryStorage(),
}: { apiKey?: string | null; storage?: Storage | null } = {}) {
  const finder = createLotFinder(() => Promise.resolve<VacantLoad>({ status: "ok", lots: LOTS }));
  const onLot = vi.fn<(lot: VacantLot | null) => void>();
  const download = vi.fn<(name: string, text: string) => void>();
  const view = render(
    <LotReview
      finder={finder}
      apiKey={apiKey}
      storage={storage}
      onLot={onLot}
      download={download}
      now={() => new Date("2026-12-08T09:30:00Z")}
    />,
  );
  await act(async () => {
    await Promise.resolve();
  });
  const panel = screen.getByRole("region", { name: "Empty-lots review" });
  return { finder, onLot, download, storage, panel, view };
}

const key = (k: string, target: Element | Window = window) => {
  fireEvent.keyDown(target, { key: k });
};
const lastLotId = (onLot: ReturnType<typeof vi.fn<(lot: VacantLot | null) => void>>) =>
  onLot.mock.lastCall?.[0]?.properties.id;

describe("Empty-lots review", () => {
  it("shows the first lot and tells the map to show it (AC2)", async () => {
    const { panel, onLot } = await mount();
    expect(panel.textContent).toContain("Lot 1 of 4");
    expect(panel.textContent).toContain("Reviewed 0 / 4 · 0 free · 0 not free · 0 skipped");
    expect(lastLotId(onLot)).toBe(1);
  });

  it("Y / N / S decide and step on; Backspace and ← undo (AC3)", async () => {
    const { panel, onLot, storage } = await mount();
    key("y");
    expect(lastLotId(onLot)).toBe(2);
    expect(panel.textContent).toContain("Tower site");
    key("N");
    key("s");
    expect(panel.textContent).toContain("Reviewed 3 / 4 · 1 free · 1 not free · 1 skipped");
    // Saved at once.
    const saved = JSON.parse(storage?.getItem(REVIEW_KEY) ?? "{}") as {
      decisions: Record<string, string>;
    };
    // Saved under each lot's OSM way, which survives a re-numbered snapshot.
    expect(saved.decisions).toEqual({ "way/10": "free", "way/20": "not-free", "way/30": "skip" });
    key("Backspace");
    expect(lastLotId(onLot)).toBe(3);
    key("ArrowLeft");
    expect(lastLotId(onLot)).toBe(2);
    expect(panel.textContent).toContain("Reviewed 1 / 4 · 1 free · 0 not free · 0 skipped");
  });

  it("the buttons do the same as the keys", async () => {
    const { panel, onLot } = await mount();
    const ui = within(panel);
    fireEvent.click(ui.getByRole("button", { name: "Free (Y)" }));
    fireEvent.click(ui.getByRole("button", { name: "Not free (N)" }));
    fireEvent.click(ui.getByRole("button", { name: "Skip (S)" }));
    expect(panel.textContent).toContain("Reviewed 3 / 4 · 1 free · 1 not free · 1 skipped");
    fireEvent.click(ui.getByRole("button", { name: "Undo (Backspace)" }));
    expect(lastLotId(onLot)).toBe(3);
  });

  it("ignores the keys while typing in a field or with a modifier held", async () => {
    const { panel } = await mount();
    const input = document.createElement("input");
    document.body.append(input);
    key("y", input);
    fireEvent.keyDown(window, { key: "y", metaKey: true });
    fireEvent.keyDown(window, { key: "n", ctrlKey: true });
    expect(panel.textContent).toContain("Reviewed 0 / 4");
    input.remove();
  });

  it("ignores a held key's auto-repeat, so one press is one decision", async () => {
    const { panel } = await mount();
    key("y");
    fireEvent.keyDown(window, { key: "y", repeat: true });
    fireEvent.keyDown(window, { key: "Backspace", repeat: true });
    expect(panel.textContent).toContain("Reviewed 1 / 4 · 1 free");
  });

  it("ignores the keys while a modal drawer or the tablet rail sheet is open", async () => {
    const { panel } = await mount();
    for (const attrs of [{ "aria-modal": "true" }, { "data-rail-scrim": "" }]) {
      const cover = document.createElement("div");
      for (const [k, val] of Object.entries(attrs)) cover.setAttribute(k, val);
      document.body.append(cover);
      key("y");
      cover.remove();
    }
    expect(panel.textContent).toContain("Reviewed 0 / 4");
  });

  it("says so when decisions cannot be saved in this browser (AC3)", async () => {
    const { panel } = await mount({ storage: null });
    expect(within(panel).getByRole("alert").textContent).toBe(
      "Not saved in this browser: export before you close the tab.",
    );
  });

  it("moves focus to the heading when the button just used goes away", async () => {
    const { panel } = await mount();
    const ui = within(panel);
    for (let i = 0; i < 4; i++) {
      const free = ui.getByRole("button", { name: "Free (Y)" });
      free.focus();
      fireEvent.click(free);
    }
    expect(document.activeElement).toBe(ui.getByRole("heading", { name: "Empty-lots review" }));
  });

  it("resumes where it was after a reload (AC3)", async () => {
    const storage = memoryStorage();
    const first = await mount({ storage });
    key("y");
    key("n");
    first.view.unmount();
    const { panel, onLot } = await mount({ storage });
    expect(panel.textContent).toContain("Reviewed 2 / 4 · 1 free · 1 not free");
    expect(lastLotId(onLot)).toBe(3);
  });

  it("the quick filter steps through Free / Not free / All, and says when none are left", async () => {
    const { panel, onLot } = await mount();
    const ui = within(panel);
    key("y");
    key("n");
    key("y");
    key("y");
    expect(panel.textContent).toContain("All 4 lots are reviewed");
    expect(lastLotId(onLot)).toBeUndefined();
    fireEvent.click(ui.getByRole("button", { name: "Not free" }));
    expect(lastLotId(onLot)).toBe(2);
    fireEvent.click(ui.getByRole("button", { name: "Free" }));
    expect(lastLotId(onLot)).toBe(1);
    fireEvent.click(ui.getByRole("button", { name: "All" }));
    expect(ui.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("exports only the Free lots as GeoJSON with verifiedAt (AC4)", async () => {
    const { panel, download } = await mount();
    key("y");
    key("n");
    key("y");
    fireEvent.click(within(panel).getByRole("button", { name: "Export verified lots (GeoJSON)" }));
    expect(download).toHaveBeenCalledTimes(1);
    const [name, text] = download.mock.calls[0] ?? ["", ""];
    expect(name).toBe("vacant-lots-reviewed-2026-12-08.geojson");
    const out = JSON.parse(text) as VacantLotCollection;
    expect(out.features.map((f) => f.properties.id)).toEqual([1, 3]);
    expect(out.verifiedAt).toBe("2026-12-08T09:30:00.000Z");
  });

  it("with a Maps key embeds the preview beside the controls (AC2)", async () => {
    const { panel } = await mount({ apiKey: "k" });
    const frame = panel.querySelector("iframe");
    expect(frame?.getAttribute("src")).toContain("/maps/embed/v1/view?key=k");
    fireEvent.click(within(panel).getByRole("button", { name: "Street View" }));
    expect(panel.querySelector("iframe")?.getAttribute("src")).toContain(
      "/maps/embed/v1/streetview?key=k",
    );
  });

  it("without a key offers new-tab links instead (AC2)", async () => {
    const { panel } = await mount();
    expect(panel.querySelector("iframe")).toBeNull();
    const links = within(panel).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(
      expect.arrayContaining([
        expect.stringContaining("basemap=satellite"),
        expect.stringContaining("map_action=pano"),
      ]),
    );
  });
});
