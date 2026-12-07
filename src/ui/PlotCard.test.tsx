// Story 6 Plot card states (DESIGN §8 Plot card row; AC1, AC2, AC4–AC7).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useStore } from "zustand";
import { afterEach, describe, expect, it } from "vitest";
import { MAX_CORNERS, toLngLat, type LngLat } from "../domain/index.ts";
import { createAppStore, type AppStore, type SiteAnswers } from "../state/store.ts";
import { EmptyStage } from "./EmptyStage.tsx";
import { PlotCard } from "./PlotCard.tsx";

afterEach(cleanup);

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y]);
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];

function setup(): AppStore {
  const store = createAppStore((cb) => {
    cb();
  }, "ratchadamri");
  render(<PlotCard store={store} search={() => Promise.resolve([])} />);
  return store;
}

function drawSquare(store: AppStore, answers?: Omit<SiteAnswers, "plot">) {
  fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
  act(() => {
    for (const c of SQUARE) store.getState().addCorner(c);
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm plot" }));
  if (answers) {
    act(() => {
      store.getState().applySiteAnswers({ plot: store.getState().scenario.plot, ...answers });
    });
  }
}

const card = () => within(screen.getByRole("region", { name: "Plot" }));

describe("drawing (AC1, AC5)", () => {
  it("Confirm is disabled with 'Add at least 3 corners' until 3 corners exist", () => {
    const store = setup();
    fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
    const confirm = screen.getByRole("button", { name: "Confirm plot" });
    expect(confirm.hasAttribute("disabled")).toBe(true);
    expect(card().getByText("Add at least 3 corners")).toBeTruthy();
    act(() => {
      store.getState().addCorner(SQUARE[0] as LngLat);
    });
    act(() => {
      store.getState().addCorner(SQUARE[1] as LngLat);
    });
    expect(card().getByText("2 corners")).toBeTruthy();
    act(() => {
      store.getState().addCorner(SQUARE[2] as LngLat);
    });
    expect(screen.getByRole("button", { name: "Confirm plot" }).hasAttribute("disabled")).toBe(
      false,
    );
  });

  it("3 corners: says Confirm makes a parallelogram or a 4th click replaces it (PK-59 AC2)", () => {
    const hint = "The dashed 4th corner completes a parallelogram; Confirm, or click a 4th corner.";
    const store = setup();
    fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
    act(() => {
      for (const c of SQUARE.slice(0, 3)) store.getState().addCorner(c);
    });
    expect(card().getByText(hint)).toBeTruthy();
    act(() => {
      store.getState().addCorner(SQUARE[3] as LngLat);
    });
    expect(card().queryByText(hint)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm plot" }));
    expect(store.getState().scenario.plot).toHaveLength(4);
  });

  it("after confirming: area in m² and rai-ngan-wah, 'Reading zone…' and a drag hint", () => {
    const store = setup();
    drawSquare(store);
    expect(card().getByText("Reading zone…")).toBeTruthy();
    expect(card().getByText(/Drag the corner pegs/)).toBeTruthy();
    act(() => {
      store.getState().applySiteAnswers({
        plot: store.getState().scenario.plot,
        zone: { status: "known", code: "พ.5" },
        prefill: { roadWidthM: 12, source: "user", note: "Width set by you." },
      });
    });
    expect(card().getByText("1,600 m²")).toBeTruthy();
    expect(card().getByText("1 rai 0 ngan 0 wah")).toBeTruthy();
  });

  it("shows the area as soon as the plot is confirmed, before any road width (Stage 8 defect D1)", () => {
    const store = setup();
    drawSquare(store);
    expect(store.getState().scenario.roadWidthM).toBeNull();
    expect(card().getByText("1,600 m²")).toBeTruthy();
    expect(card().getByText("1 rai 0 ngan 0 wah")).toBeTruthy();
  });

  it("has no Preset menu: the empty stage's example button replaces it (PK-57 AC3)", () => {
    setup();
    expect(card().queryByRole("combobox", { name: "Preset" })).toBeNull();
    expect(card().queryByText("Preset")).toBeNull();
  });
});

describe("no plot yet (PK-57)", () => {
  it("offers the Ratchadamri example beside Draw a plot, so it works without the 3D view", () => {
    const store = createAppStore((cb) => {
      cb();
    });
    render(<PlotCard store={store} search={() => Promise.resolve([])} />);
    fireEvent.click(card().getByRole("button", { name: "Try the Ratchadamri example" }));
    expect(store.getState().presetId).toBe("ratchadamri");
    expect(store.getState().evaluation?.status).toBe("ok");
    // With a plot on screen it is gone (focus stays in the card); Clear plot brings it back.
    expect(card().queryByRole("button", { name: "Try the Ratchadamri example" })).toBeNull();
    expect(document.activeElement).toBe(card().getByRole("button", { name: "Draw a plot" }));
    act(() => {
      store.getState().clearPlot();
    });
    expect(card().getByRole("button", { name: "Try the Ratchadamri example" })).toBeTruthy();
  });
});

describe("keyboard focus after the empty card's example (Stage 9)", () => {
  it("moves to the Plot card instead of dropping to the page", () => {
    const store = createAppStore((cb) => {
      cb();
    });
    function Both() {
      const empty = useStore(store, (s) => s.scenario.plot.length === 0);
      return (
        <>
          <PlotCard store={store} search={() => Promise.resolve([])} />
          {empty && <EmptyStage store={store} />}
        </>
      );
    }
    render(<Both />);
    const example = within(screen.getByRole("region", { name: "No plot yet" })).getByRole(
      "button",
      { name: "Try the Ratchadamri example" },
    );
    example.focus();
    fireEvent.click(example);
    expect(screen.queryByRole("region", { name: "No plot yet" })).toBeNull();
    expect(document.activeElement).toBe(card().getByRole("button", { name: "Draw a plot" }));
  });
});

describe("zone (AC2, AC7)", () => {
  const estimate = {
    roadWidthM: 20,
    source: "estimate",
    note: "Estimate from 4 lanes, confirm",
  } as const;

  it("a zone without loaded rules shows the what-if line, and keeps it under an override (A2)", () => {
    const store = setup();
    drawSquare(store, { zone: { status: "known", code: "ย.3" }, prefill: estimate });
    const whatIf = "This zone's rules aren't loaded; showing พ.5 rules as a what-if.";
    expect(card().getByText(whatIf)).toBeTruthy();
    fireEvent.change(card().getByRole("combobox", { name: "Zone rules" }), {
      target: { value: "พ.5" },
    });
    expect(store.getState().scenario.zoneOverride).toBe("พ.5");
    expect(card().getByText(whatIf)).toBeTruthy();
  });

  it("while the zone is read, no what-if line; an override shows it with the results (A4)", () => {
    const store = setup();
    drawSquare(store);
    expect(card().queryByText(/what-if/)).toBeNull();
    fireEvent.change(card().getByRole("combobox", { name: "Zone rules" }), {
      target: { value: "พ.5" },
    });
    expect(
      card().getByText("This zone's rules aren't loaded; showing พ.5 rules as a what-if."),
    ).toBeTruthy();
  });

  it("outside the plan area shows the outside-Bangkok wording", () => {
    const store = setup();
    drawSquare(store, { zone: { status: "outside" }, prefill: estimate });
    expect(
      card().getByText(
        "This plot is outside the Bangkok plan area; showing พ.5 rules as a what-if.",
      ),
    ).toBeTruthy();
  });

  it("Ratchadamri preset can be overridden to ย.10 and updates the zone chip and limits (PK-47 AC1)", () => {
    const store = setup();
    const select = card().getByRole<HTMLSelectElement>("combobox", { name: "Zone rules" });
    expect(select.value).toBe("พ.5");
    fireEvent.change(select, { target: { value: "ย.10" } });
    fireEvent.click(card().getByRole("radio", { name: "Residential condominium" }));
    expect(store.getState().scenario.zoneOverride).toBe("ย.10");
    expect(card().getByText("ย.10 Residential")).toBeTruthy();
    expect(card().getByText("This plot is in พ.5; showing ย.10 rules as a what-if.")).toBeTruthy();
    const ev = store.getState().evaluation;
    if (ev?.status !== "ok") throw new Error("expected ok");
    expect(ev.limits.find((r) => r.key === "floor-area")?.permitted).toBe(51_200);
    expect(ev.limits.find((r) => r.key === "open-space")?.permitted).toBe(2_048);
  });

  it("a drawn plot detected in ย.10 uses ย.10 rules with no what-if notice (PK-47)", () => {
    const store = setup();
    drawSquare(store, { zone: { status: "known", code: "ย.10" }, prefill: estimate });
    expect(card().getByText("Zone").nextElementSibling?.textContent).toContain("ย.10");
    expect(card().queryByText(/what-if/)).toBeNull();
    // Overriding a drawn ย.10 plot to พ.5 shows the loaded-zone override notice and links aria-describedby.
    const select = card().getByRole<HTMLSelectElement>("combobox", { name: "Zone rules" });
    expect(select.getAttribute("aria-describedby")).toBeNull();
    fireEvent.change(select, { target: { value: "พ.5" } });
    const notice = card().getByRole("status", { name: "Zone notice" });
    expect(notice.textContent).toBe("This plot is in ย.10; showing พ.5 rules as a what-if.");
    expect(select.getAttribute("aria-describedby")).toBe(notice.id);
  });

  it("preset Zone chip stays in sync when evaluation is invalid and when zoneOverride is null (Stage 9)", () => {
    const store = setup();
    const select = card().getByRole<HTMLSelectElement>("combobox", { name: "Zone rules" });
    act(() => {
      store.getState().setRoadWidth(null);
    });
    expect(store.getState().evaluation?.status).toBe("invalid");
    fireEvent.change(select, { target: { value: "ย.10" } });
    expect(card().getByText("ย.10 Residential")).toBeTruthy();
    expect(card().getByRole("status", { name: "Zone notice" }).textContent).toBe(
      "This plot is in พ.5; showing ย.10 rules as a what-if.",
    );
    // Clearing zoneOverride on a preset falls back cleanly to the preset's native zone.
    act(() => {
      store.getState().setZoneOverride(null);
    });
    expect(select.value).toBe("พ.5");
    expect(card().getByText("พ.5 Commercial")).toBeTruthy();
    expect(card().getByRole("status", { name: "Zone notice" }).textContent).toBe("");
  });
});

describe("road (AC2, AC6, research R5)", () => {
  it("an estimate is shown with its source and must be confirmed", () => {
    const store = setup();
    drawSquare(store, {
      zone: { status: "known", code: "พ.5" },
      roadName: "Silom Road",
      frontageEdge: 1,
      prefill: { roadWidthM: 20, source: "estimate", note: "Estimate from 4 lanes, confirm" },
    });
    expect(card().getByText("Road: Silom Road")).toBeTruthy();
    expect(card().getByText("Estimate from 4 lanes, confirm")).toBeTruthy();
    expect(store.getState().evaluation?.status).toBe("invalid");
    fireEvent.click(card().getByRole("button", { name: "Use 20 m" }));
    expect(store.getState().evaluation?.status).toBe("ok");
  });

  it("no width: the field is empty and says Required; + sets a width", () => {
    const store = setup();
    drawSquare(store, {
      zone: { status: "known", code: "พ.5" },
      prefill: {
        roadWidthM: null,
        source: "unset",
        note: "No width in the map data; enter the right-of-way",
      },
    });
    const width = card().getByRole<HTMLInputElement>("spinbutton", { name: "Road width (m)" });
    expect(width.value).toBe("");
    expect(width.placeholder).toBe("Required");
    expect(width.getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(card().getByRole("button", { name: "Wider road" }));
    expect(store.getState().scenario.roadWidthM).toBe(1);
    expect(width.value).toBe("1");
  });

  it("the width can be typed: whole metres, empty clears it (Stage 9 nit)", () => {
    const store = setup();
    drawSquare(store, { zone: { status: "known", code: "พ.5" } });
    const width = card().getByRole<HTMLInputElement>("spinbutton", { name: "Road width (m)" });
    fireEvent.change(width, { target: { value: "14.6" } });
    expect(store.getState().scenario.roadWidthM).toBe(15);
    expect(store.getState().scenario.roadWidthSource).toBe("user");
    fireEvent.blur(width);
    expect(width.value).toBe("15");
    fireEvent.change(width, { target: { value: "" } });
    expect(store.getState().scenario.roadWidthM).toBeNull();
  });

  it("the edge picker steps through edges", () => {
    const store = setup();
    drawSquare(store, { zone: { status: "known", code: "พ.5" }, frontageEdge: 1 });
    expect(card().getByText("Edge 2 of 4")).toBeTruthy();
    fireEvent.click(card().getByRole("button", { name: "Next edge" }));
    expect(store.getState().scenario.frontageEdge).toBe(2);
    fireEvent.click(card().getByRole("button", { name: "Previous edge" }));
    fireEvent.click(card().getByRole("button", { name: "Previous edge" }));
    fireEvent.click(card().getByRole("button", { name: "Previous edge" }));
    expect(store.getState().scenario.frontageEdge).toBe(3);
  });
});

it("crossing edges: the card says how to fix it (AC4)", () => {
  const store = setup();
  drawSquare(store, {
    zone: { status: "known", code: "พ.5" },
    prefill: { roadWidthM: 12, source: "user", note: "" },
  });
  act(() => {
    store.getState().moveCorner(2, at(0, -40));
  });
  expect(card().getByRole("status", { name: "Plot shape" }).textContent).toContain(
    "Plot edges cross; drag a corner to fix",
  );
});

it("the shape message lives in one always-present status region, not a flickering alert", () => {
  const store = setup();
  drawSquare(store, { zone: { status: "known", code: "พ.5" } });
  const region = card().getByRole("status", { name: "Plot shape" });
  expect(region.textContent).toBe("");
  expect(card().queryByRole("alert")).toBeNull();
});

describe("drawing checks (Stage 9 B2, B3)", () => {
  function startWith(store: AppStore, corners: readonly LngLat[]) {
    fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
    act(() => {
      for (const c of corners) store.getState().addCorner(c);
    });
  }

  it("Confirm points at the reason it is disabled", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Draw a plot" }));
    const confirm = screen.getByRole("button", { name: "Confirm plot" });
    expect(confirm.getAttribute("aria-describedby")).toBeTruthy();
    const hint = document.getElementById(confirm.getAttribute("aria-describedby") ?? "");
    expect(hint?.textContent).toContain("Add at least 3 corners");
  });

  it("corners on one line: Confirm is disabled and says the plot has no area", () => {
    const store = setup();
    startWith(store, [at(0, 0), at(10, 0), at(20, 0)]);
    expect(screen.getByRole("button", { name: "Confirm plot" }).hasAttribute("disabled")).toBe(
      true,
    );
    expect(card().getByText("The plot has no area; move a corner")).toBeTruthy();
  });

  it(`at ${String(MAX_CORNERS)} corners the card says it is the limit`, () => {
    const store = setup();
    startWith(
      store,
      Array.from({ length: MAX_CORNERS }, (_, i) => {
        const a = (i / MAX_CORNERS) * 2 * Math.PI;
        return at(40 * Math.cos(a), 40 * Math.sin(a));
      }),
    );
    expect(card().getByText(`Use at most ${String(MAX_CORNERS)} corners`)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Confirm plot" }).hasAttribute("disabled")).toBe(
      false,
    );
  });
});

describe("keyboard focus when buttons disappear (Stage 9 D1)", () => {
  /** The stage's empty card shows only while there is no plot, as in Stage.tsx. */
  function Shell({ store }: { store: AppStore }) {
    const empty = useStore(store, (s) => s.draw.mode === "idle" && s.scenario.plot.length === 0);
    return (
      <>
        {empty && <EmptyStage store={store} />}
        <PlotCard store={store} search={() => Promise.resolve([])} />
      </>
    );
  }

  it("'Draw a plot' moves focus to the drawing instructions; Confirm moves it to 'Draw a new plot'", () => {
    const store = setup();
    const draw = card().getByRole("button", { name: "Draw a plot" });
    draw.focus();
    fireEvent.click(draw);
    expect(document.activeElement?.textContent).toContain(
      "Click the map at each corner of the plot",
    );
    act(() => {
      for (const c of SQUARE) store.getState().addCorner(c);
    });
    const confirm = screen.getByRole("button", { name: "Confirm plot" });
    confirm.focus();
    fireEvent.click(confirm);
    expect(document.activeElement).toBe(card().getByRole("button", { name: "Draw a new plot" }));
  });

  it("Cancel moves focus back to 'Draw a plot'", () => {
    setup();
    fireEvent.click(card().getByRole("button", { name: "Draw a plot" }));
    const cancel = screen.getByRole("button", { name: "Cancel" });
    cancel.focus();
    fireEvent.click(cancel);
    expect(document.activeElement).toBe(card().getByRole("button", { name: "Draw a plot" }));
  });

  it("the empty stage's 'Draw a plot' also lands on the instructions", () => {
    const store = createAppStore((cb) => {
      cb();
    }, "ratchadamri");
    store.getState().clearPlot();
    render(<Shell store={store} />);
    const region = screen.getByRole("region", { name: "No plot yet" });
    const draw = within(region).getByRole("button", { name: "Draw a plot" });
    draw.focus();
    fireEvent.click(draw);
    expect(screen.queryByRole("region", { name: "No plot yet" })).toBeNull();
    expect(document.activeElement?.textContent).toContain(
      "Click the map at each corner of the plot",
    );
  });
});

describe("building type and Recommend one (US3-3, US3-4)", () => {
  it("lists the six options", () => {
    setup();
    const group = card().getByRole("group", { name: "Building type" });
    expect(
      within(group)
        .getAllByRole("radio")
        .map((r) => r.closest("label")?.textContent),
    ).toEqual([
      "Office over retail",
      "Residential condominium",
      "Hotel with retail below",
      "Retail and leisure",
      "Mixed use",
      "Recommend one",
    ]);
  });

  it("Recommend one shows the pick and its one-sentence reason, with no money", () => {
    setup();
    fireEvent.click(card().getByRole("radio", { name: "Recommend one" }));
    const line = card().getByRole("status", { name: "Recommendation" });
    expect(line.textContent).toMatch(
      /^All five types reach the same floor area, 64,000 m²; .+ leaves the most for uses after parking/,
    );
    expect(line.textContent).not.toMatch(/฿|baht|THB|\$|price|cost|profit/i);
  });

  it("says it is comparing while the five types are evaluated", () => {
    const queue: (() => void)[] = [];
    const store = createAppStore((cb) => {
      queue.push(cb);
    }, "ratchadamri");
    render(<PlotCard store={store} search={() => Promise.resolve([])} />);
    // The example is already on "Recommend one" (PK-101): a what-if starts a new comparison.
    act(() => {
      store.getState().setRoadWidth(20);
    });
    act(() => {
      queue.shift()?.();
    });
    expect(card().getByRole("status", { name: "Recommendation" }).textContent).toBe(
      "Comparing building types…",
    );
  });

  it("marks the pick 'Out of date' while the input is invalid (FR-054), and clears it after", () => {
    const store = setup();
    fireEvent.click(card().getByRole("radio", { name: "Recommend one" }));
    const reason = card().getByRole("status", { name: "Recommendation" }).textContent;
    act(() => {
      store.getState().setRoadWidth(null);
    });
    expect(store.getState().evaluation?.status).toBe("invalid");
    const line = card().getByRole("status", { name: "Recommendation" });
    expect(line.textContent).toBe(`Out of date: ${reason}`);
    expect(line.className).toMatch(/stale/i);
    act(() => {
      store.getState().setRoadWidth(30);
    });
    expect(card().getByRole("status", { name: "Recommendation" }).textContent).toBe(reason);
  });

  it("says no type fits when every type is infeasible (T2)", () => {
    const store = setup();
    const small = [at(-6, -6), at(6, -6), at(6, 6), at(-6, 6)];
    act(() => {
      const s = store.getState();
      s.startDrawing();
      for (const c of small) store.getState().addCorner(c);
      store.getState().confirmDrawing();
      store.getState().applySiteAnswers({
        plot: store.getState().scenario.plot,
        zone: { status: "known", code: "พ.5" },
        frontageEdge: 0,
        roadName: "Test Road",
        prefill: { roadWidthM: 30, source: "estimate", note: "" },
        nearStation: false,
      });
      store.getState().setRoadWidth(30);
      store.getState().setAssumptions({
        basementLevels: 0,
        parkingM2PerSpace: 50,
        condoUnitM2: 20,
        hotelRoomM2: 18,
      });
    });
    fireEvent.click(card().getByRole("radio", { name: "Recommend one" }));
    expect(card().getByRole("status", { name: "Recommendation" }).textContent).toBe(
      "No building type fits on this plot and road.",
    );
  });

  it("shows no recommendation line for a single type", () => {
    setup();
    fireEvent.click(card().getByRole("radio", { name: "Hotel with retail below" }));
    expect(card().queryByRole("status", { name: "Recommendation" })).toBeNull();
  });

  it("T083: shows the large-plot notice above 10 ha and the corner/two-road notice", () => {
    const store = setup();
    expect(card().queryByText(/Very large plot/i)).toBeNull();
    expect(card().getByText(/corner and two-road rules are not applied/i)).toBeTruthy();
    const huge = [at(-200, -150), at(200, -150), at(200, 150), at(-200, 150)];
    act(() => {
      store.getState().startDrawing();
      for (const c of huge) store.getState().addCorner(c);
      store.getState().confirmDrawing();
      store.getState().applySiteAnswers({
        plot: store.getState().scenario.plot,
        zone: { status: "known", code: "พ.5" },
        frontageEdge: 0,
        roadName: "Test Road",
        prefill: { roadWidthM: 30, source: "estimate", note: "" },
        nearStation: true,
      });
      store.getState().confirmRoadWidth();
    });
    expect(
      card().getByText(/Very large plot \(over 10 ha\): designs may use only part of the plot/i),
    ).toBeTruthy();
  });
});
