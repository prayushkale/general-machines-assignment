// S15 AC1 / AC3: the missions tracker in the rail.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { emitBuildReady } from "../state/build.ts";
import { createAppStore } from "../state/store.ts";
import { createLotFinder } from "./lotFinder.ts";
import { MISSIONS_KEY, createMissions } from "./missions.ts";
import { Missions } from "./Missions.tsx";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const sync = (cb: () => void) => {
  cb();
};

function setup() {
  const store = createAppStore(sync);
  const finder = createLotFinder(() => new Promise(() => undefined));
  const missions = createMissions(localStorage);
  render(<Missions store={store} finder={finder} missions={missions} />);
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
