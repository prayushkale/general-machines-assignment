// S15 AC1 / AC3: the missions tracker in the rail.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { emitBuildReady } from "../state/build.ts";
import { createAppStore } from "../state/store.ts";
import { createLotFinder } from "./lotFinder.ts";
import { MISSIONS_KEY, createMissions, type Missions as MissionsStore } from "./missions.ts";
import { Missions, useMissionTracking } from "./Missions.tsx";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const sync = (cb: () => void) => {
  cb();
};

/** As App wires it: App tracks the steps; the card, when shown, only displays them. */
function Tracked({
  store,
  finder,
  missions,
  card = true,
}: {
  store: ReturnType<typeof createAppStore>;
  finder: ReturnType<typeof createLotFinder>;
  missions: MissionsStore;
  card?: boolean;
}) {
  useMissionTracking(store, finder, missions);
  return card ? <Missions missions={missions} /> : null;
}

function setup(card = true) {
  const store = createAppStore(sync);
  const finder = createLotFinder(() => new Promise(() => undefined));
  const missions = createMissions(localStorage);
  render(<Tracked store={store} finder={finder} missions={missions} card={card} />);
  return { store, finder, missions };
}

const step = (label: string) =>
  within(screen.getByRole("list", { name: "Steps" }))
    .getByText(label)
    .closest("li");

describe("Missions", () => {
  it("lists the four steps, none done, as a labelled region", () => {
    setup();
    const region = screen.getByRole("region", { name: "First steps" });
    expect(within(region).getByText("0 of 4")).toBeTruthy();
    for (const label of ["Find a lot", "Draw it", "Choose a type", "Watch it build"]) {
      expect(step(label)?.getAttribute("data-done")).toBe("false");
    }
  });

  it("ticks steps off as they happen and marks the next one", () => {
    const { store, finder } = setup();
    expect(step("Find a lot")?.getAttribute("aria-current")).toBe("step");
    act(() => {
      void finder.getState().find([100.54, 13.745]);
    });
    expect(step("Find a lot")?.getAttribute("data-done")).toBe("true");
    expect(step("Draw it")?.getAttribute("aria-current")).toBe("step");
    act(() => {
      store.getState().setPreset("ratchadamri");
      store.getState().setBuildingType("office-retail");
    });
    expect(step("Choose a type")?.getAttribute("data-done")).toBe("true");
    act(() => {
      emitBuildReady({ key: "ratchadamri" });
    });
    expect(step("Watch it build")?.getAttribute("data-done")).toBe("true");
    expect(screen.getByText("3 of 4")).toBeTruthy();
  });

  it("ticks steps off while the card is not shown (PK-100: first load hides the Plot card)", () => {
    const { store, finder, missions } = setup(false);
    act(() => {
      void finder.getState().find([100.54, 13.745]);
      store.getState().setPreset("ratchadamri");
      store.getState().setBuildingType("office-retail");
    });
    expect(missions.get().done).toEqual(expect.arrayContaining(["find", "type"]));
  });

  it("is a sub-heading inside the Plot card", () => {
    render(<Missions missions={createMissions(localStorage)} inline />);
    expect(screen.getByRole("heading", { name: "First steps", level: 3 })).toBeTruthy();
  });

  it("says so when every step is done", () => {
    const { missions } = setup();
    act(() => {
      for (const id of ["find", "draw", "type", "build"] as const) missions.complete(id);
    });
    expect(screen.getByText("4 of 4")).toBeTruthy();
    expect(screen.getByText(/You've seen the whole loop/)).toBeTruthy();
  });

  it("can be dismissed, and stays dismissed next visit", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Hide first steps" }));
    expect(screen.queryByRole("region", { name: "First steps" })).toBeNull();
    expect(JSON.parse(localStorage.getItem(MISSIONS_KEY) ?? "{}")).toMatchObject({
      dismissed: true,
    });
    cleanup();
    setup();
    expect(screen.queryByRole("region", { name: "First steps" })).toBeNull();
  });

  it("shows no badges, score or challenge (AC3)", () => {
    setup();
    const text = screen.getByRole("region", { name: "First steps" }).textContent;
    expect(text).not.toMatch(/badge|score|points|challenge|level up|xp/i);
  });
});
