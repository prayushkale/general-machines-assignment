// PK-71 "Describe it in words" (AC1, AC2). The Worker is a stand-in; the store is real.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppStore, type AppStore } from "../state/store.ts";
import { App } from "./App.tsx";
import { describeAi, type Describe } from "./describeApi.ts";
import { PlotCard } from "./PlotCard.tsx";

afterEach(cleanup);

const HOTEL = { buildingType: "hotel-retail", roadWidthM: 12, nearStation: true } as const;
const returning =
  (settings: Record<string, unknown>): Describe =>
  () =>
    Promise.resolve({ ok: true, settings } as Awaited<ReturnType<Describe>>);

function setup(describeFn?: Describe): AppStore {
  const store = createAppStore((cb) => {
    cb();
  }, "ratchadamri");
  render(<PlotCard store={store} search={() => Promise.resolve([])} describe={describeFn} />);
  return store;
}

const field = () => screen.getByRole("textbox", { name: "Describe it in words" });
async function fill(text: string) {
  fireEvent.change(field(), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Fill settings" }));
  await screen.findByRole("status", { name: "Describe result" });
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Fill settings" }).hasAttribute("disabled")).toBe(
      false,
    );
  });
}
const flashing = (el: Element) => el.closest("[data-flash]")?.getAttribute("data-flash") === "on";
const stationGroup = () => screen.getByRole("group", { name: "Rail station within 500 m" });
const typeGroup = () => screen.getByRole("group", { name: "Building type" });
const roadField = () => screen.getByRole("spinbutton", { name: "Road width (m)" });

describe("Describe it in words (AC1)", () => {
  it("sits at the top of the plot card, before place search", () => {
    setup(returning(HOTEL));
    const card = screen.getByRole("region", { name: "Plot" });
    const controls = card.querySelectorAll("input, button, select");
    expect(controls[0]).toBe(field());
    expect(field().getAttribute("placeholder")).toMatch(/hotel on a 12 m soi near BTS/);
  });

  it("fills the settings it read, flashes the changed fields, and never moves the plot", async () => {
    const d = vi.fn(returning(HOTEL));
    const store = setup(d);
    // The example is already a hotel near a station: start from something else.
    act(() => {
      store.getState().setBuildingType("condo");
      store.getState().setNearStation(false);
    });
    const before = store.getState().scenario;

    await fill("hotel on a 12 m soi near BTS");

    expect(d).toHaveBeenCalledWith("hotel on a 12 m soi near BTS", expect.any(AbortSignal));
    const after = store.getState().scenario;
    expect(after.buildingType).toBe("hotel-retail");
    expect(after.roadWidthM).toBe(12);
    expect(after.nearStation).toBe(true);
    expect(after.plot).toEqual(before.plot);
    expect(after.frontageEdge).toBe(before.frontageEdge);
    expect(after.zoneOverride).toBe(before.zoneOverride);

    expect(flashing(typeGroup())).toBe(true);
    expect(flashing(roadField())).toBe(true);
    expect(flashing(stationGroup())).toBe(true);
    expect(screen.getByRole("status", { name: "Describe result" }).textContent).toMatch(
      /Hotel with retail below/,
    );
  });

  it("does not flash a field the text left alone or already matched", async () => {
    const store = setup(returning({ buildingType: null, roadWidthM: 12, nearStation: null }));
    const type = store.getState().scenario.buildingType;
    await fill("12 m soi");
    expect(store.getState().scenario.buildingType).toBe(type);
    expect(flashing(typeGroup())).toBe(false);
    expect(flashing(stationGroup())).toBe(false);
    expect(flashing(roadField())).toBe(true);
  });

  it("one Reset puts every filled setting back", async () => {
    const store = setup(returning(HOTEL));
    const before = store.getState().scenario;
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();
    await fill("hotel on a 12 m soi near BTS");

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    const after = store.getState().scenario;
    expect(after.buildingType).toBe(before.buildingType);
    expect(after.roadWidthM).toBe(before.roadWidthM);
    expect(after.nearStation).toBe(before.nearStation);
    expect(after.plot).toEqual(before.plot);
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();
  });

  it("a second fill keeps Reset pointing at the settings before the first", async () => {
    let next: Record<string, unknown> = HOTEL;
    const store = setup(() => Promise.resolve({ ok: true, settings: next } as never));
    const before = store.getState().scenario;
    await fill("hotel on a 12 m soi near BTS");
    next = { buildingType: "condo", roadWidthM: null, nearStation: null };
    await fill("condo");
    expect(store.getState().scenario.buildingType).toBe("condo");
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(store.getState().scenario.buildingType).toBe(before.buildingType);
    expect(store.getState().scenario.roadWidthM).toBe(before.roadWidthM);
  });

  it("says so when the text sets nothing, and changes nothing", async () => {
    const store = setup(returning({ buildingType: null, roadWidthM: null, nearStation: null }));
    const before = store.getState().scenario;
    await fill("something lovely");
    expect(store.getState().scenario).toEqual(before);
    expect(screen.getByRole("status", { name: "Describe result" }).textContent).toMatch(
      /nothing to set/i,
    );
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull();
  });

  it("shows the Worker's error as a sentence", async () => {
    setup(() => Promise.resolve({ ok: false, error: "Too many requests: wait a minute." }));
    await fill("hotel");
    expect(screen.getByRole("status", { name: "Describe result" }).textContent).toBe(
      "Too many requests: wait a minute.",
    );
  });

  it("does not send empty text", () => {
    const d = vi.fn(returning(HOTEL));
    setup(d);
    fireEvent.click(screen.getByRole("button", { name: "Fill settings" }));
    expect(d).not.toHaveBeenCalled();
  });
});

describe("hidden without a key (AC2)", () => {
  it("is absent from the plot card when no describe function is given", () => {
    setup(undefined);
    expect(screen.queryByRole("textbox", { name: "Describe it in words" })).toBeNull();
  });

  it("App shows it only when the Worker has a key", async () => {
    const store = () =>
      createAppStore((cb) => {
        cb();
      });
    const off = vi.fn(() => Promise.resolve(false));
    render(<App store={store()} aiCheck={off} />);
    await waitFor(() => {
      expect(off).toHaveBeenCalled();
    });
    expect(screen.queryByRole("textbox", { name: "Describe it in words" })).toBeNull();
    cleanup();

    render(<App store={store()} aiCheck={() => Promise.resolve(true)} describe={vi.fn()} />);
    expect(await screen.findByRole("textbox", { name: "Describe it in words" })).toBeTruthy();
  });
});

describe("describeAi (browser side of /api/ai/parse)", () => {
  const reply = (status: number, body: unknown) => () =>
    Promise.resolve(new Response(JSON.stringify(body), { status }));

  it("posts the text and returns the checked settings", async () => {
    const f = vi.fn(reply(200, { settings: HOTEL }));
    const r = await describeAi("hotel", undefined, f);
    expect(r).toEqual({ ok: true, settings: HOTEL });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/ai/parse");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ text: "hotel" });
  });

  it("rejects a reply that is not settings, and never throws", async () => {
    const bad = await describeAi("x", undefined, reply(200, { settings: { plot: [] } }));
    expect(bad.ok).toBe(false);
    const err = await describeAi("x", undefined, reply(502, { error: "Claude did not answer." }));
    expect(err).toEqual({ ok: false, error: "Claude did not answer." });
    const many = await describeAi("x", undefined, reply(429, {}));
    expect(many).toEqual({ ok: false, error: expect.stringMatching(/wait a minute/) as string });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const down = await describeAi("x", undefined, () => Promise.reject(new Error("offline")));
    expect(down.ok).toBe(false);
  });
});
