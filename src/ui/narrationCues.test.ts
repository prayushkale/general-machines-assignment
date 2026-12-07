// S14 AC2: what the narration says, and when, read from the app store's changes.
import { describe, expect, it } from "vitest";
import { captionOf, type Line } from "../audio/lines.ts";
import { prefillRoadWidth } from "../data/siteQueries.ts";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { PRESETS } from "../state/presets.ts";
import { createAppStore } from "../state/store.ts";
import type { Design } from "../domain/index.ts";
import type { OkEvaluation } from "../state/store.ts";
import { buildCue, limitedBy, subscribeCues } from "./narrationCues.ts";

const ORIGIN: LngLat = [100.5408, 13.7453];
const at = (x: number, y: number): LngLat => toLngLat(ORIGIN, [x, y] as Vec2);
const SQUARE = [at(-20, -20), at(20, -20), at(20, 20), at(-20, 20)];

function setup() {
  let queue: (() => void)[] = [];
  const store = createAppStore((cb) => {
    queue.push(cb);
  });
  const flush = () => {
    const q = queue;
    queue = [];
    q.forEach((cb) => {
      cb();
    });
  };
  const cues: Line[] = [];
  let hushes = 0;
  subscribeCues(
    store,
    (line) => cues.push(line),
    () => {
      hushes += 1;
    },
  );
  const said = () => cues.map(captionOf);
  /** Every frame until none is left: "Recommend one" (the example's type) takes five. */
  const flushAll = () => {
    while (queue.length > 0) flush();
  };
  return { store, flush, flushAll, said, hushes: () => hushes };
}

/** Lets the batched cue check (a microtask) run. */
const settle = () => Promise.resolve();

function drawSquare(store: ReturnType<typeof setup>["store"]) {
  const st = store.getState();
  st.startDrawing();
  for (const c of SQUARE) store.getState().addCorner(c);
  store.getState().confirmDrawing();
  return store.getState().scenario.plot;
}

describe("plotCues", () => {
  it("speaks the plot when the example loads: area, zone and road", async () => {
    const { store, said } = setup();
    const preset = PRESETS[0];
    if (!preset) throw new Error("no preset");
    store.getState().setPreset(preset.id);
    await settle();
    expect(said()).toHaveLength(1);
    expect(said()[0]).toMatch(
      /^Plot chosen: [\d,]+ square metres, zone พ\.5 commercial, on .+, \d+ metres wide\.$/,
    );
  });

  it("waits for a drawn plot's site answers, then speaks it and asks for the road edge", async () => {
    const { store, said } = setup();
    const plot = drawSquare(store);
    await settle();
    expect(said()).toHaveLength(0);
    store.getState().applySiteAnswers({
      plot,
      zone: { status: "known", code: "พ.5" },
      frontageEdge: -1,
      roadName: null,
      prefill: prefillRoadWidth(null, "none-near"),
    });
    await settle();
    expect(said()).toEqual([
      expect.stringMatching(
        /^Plot chosen: 1,600 square metres, zone พ\.5 commercial, no road found yet\.$/,
      ),
      expect.stringMatching(/^Pick the road edge/),
    ]);
  });

  it("does not ask for a width that arrives with the road", async () => {
    const { store, said } = setup();
    const plot = drawSquare(store);
    await settle();
    store.getState().applySiteAnswers({
      plot,
      zone: { status: "known", code: "พ.5" },
      frontageEdge: 2,
      roadName: "Soi Lang Suan",
      prefill: { roadWidthM: 8, source: "estimate", note: "Estimate from 2 lanes, confirm" },
    });
    await settle();
    expect(said()).toEqual([expect.stringContaining("on Soi Lang Suan, 8 metres wide.")]);
  });

  it("an unnamed road is a road: no edge prompt, and its width is used", async () => {
    const { store, said } = setup();
    const plot = drawSquare(store);
    await settle();
    store.getState().applySiteAnswers({
      plot,
      zone: { status: "known", code: "พ.5" },
      frontageEdge: 2,
      roadName: null,
      prefill: { roadWidthM: 6, source: "estimate", note: "Estimate from 1 lanes, confirm" },
    });
    await settle();
    expect(said()).toEqual([expect.stringContaining("on an unnamed road, 6 metres wide.")]);
  });

  it("hushes when the plot goes (Start over) or a new drawing starts", async () => {
    const { store, hushes } = setup();
    const preset = PRESETS[0];
    if (!preset) throw new Error("no preset");
    store.getState().setPreset(preset.id);
    await settle();
    expect(hushes()).toBe(0);
    store.getState().startOver();
    await settle();
    expect(hushes()).toBe(1);
    store.getState().setPreset(preset.id);
    await settle();
    store.getState().startDrawing();
    await settle();
    expect(hushes()).toBe(2);
    store.getState().cancelDrawing();
    await settle();
    // "Use this lot as my plot" swaps the plot in one update.
    store.getState().adoptPlot(SQUARE);
    await settle();
    expect(hushes()).toBe(3);
  });

  it("asks for the road width when the road is found without one", async () => {
    const { store, said } = setup();
    const plot = drawSquare(store);
    await settle();
    store.getState().applySiteAnswers({
      plot,
      zone: { status: "known", code: "พ.5" },
      frontageEdge: 1,
      roadName: "Soi Lang Suan",
      prefill: { roadWidthM: null, source: "unset", note: "No width in the map data" },
    });
    await settle();
    expect(said()).toEqual([
      expect.stringContaining("on Soi Lang Suan, width not set"),
      expect.stringMatching(/^Set the road width/),
    ]);
  });

  it("asks for the road width again after the road edge is picked, while it is still unset", async () => {
    const { store, said } = setup();
    const plot = drawSquare(store);
    await settle();
    store.getState().applySiteAnswers({
      plot,
      zone: { status: "known", code: "พ.5" },
      frontageEdge: -1,
      roadName: null,
      prefill: prefillRoadWidth(null, "none-near"),
    });
    await settle();
    store.getState().setFrontageEdge(2);
    await settle();
    expect(said().at(-1)).toMatch(/^Set the road width/);
    store.getState().setRoadWidth(12);
    await settle();
    store.getState().setFrontageEdge(3);
    await settle();
    expect(said().filter((s) => s.startsWith("Set the road width"))).toHaveLength(1);
  });

  it("stays quiet on what-if tweaks and corner drags", async () => {
    const { store, flush, said } = setup();
    const preset = PRESETS[0];
    if (!preset) throw new Error("no preset");
    store.getState().setPreset(preset.id);
    flush();
    await settle();
    store.getState().setRoadWidth(20);
    await settle();
    // The example starts with a station within 500 m (PK-85), so the what-if answers No.
    store.getState().setNearStation(false);
    flush();
    store.getState().moveCorner(0, at(-30, -30));
    await settle();
    expect(said()).toHaveLength(1);
  });
});

describe("buildCue", () => {
  it("is null before there is a result", () => {
    const { store } = setup();
    expect(buildCue(store.getState())).toBeNull();
  });

  it("describes the selected design: type, floors, total, share of the cap, limiting rule", () => {
    const { store, flushAll } = setup();
    const preset = PRESETS[0];
    if (!preset) throw new Error("no preset");
    store.getState().setPreset(preset.id);
    flushAll();
    const line = buildCue(store.getState());
    if (!line) throw new Error("no line");
    const text = captionOf(line);
    const st = store.getState();
    const design = st.lastValid?.designs.find((d) => d.typology === st.scenario.selectedDesign);
    if (!design) throw new Error("no design");
    expect(text).toMatch(/^Building ready: /);
    if (design.feasible) {
      expect(text).toContain(`${String(design.floorsAbove)} floors`);
      expect(text).toMatch(/\d+% of the allowed floor area/);
      expect(text).toMatch(/limits it most\.$/);
    } else {
      expect(text).toContain("It does not work");
    }
  });
});

describe("limitedBy", () => {
  const result = { zone: { far: 10 }, plot: { areaM2: 6400 } } as unknown as OkEvaluation;
  const design = (d: Partial<Design>) =>
    ({ class: "high", gfaCapM2: 64_000, totalGfaM2: 64_000, checklist: [], ...d }) as Design;

  it("names FAR when the design reaches the FAR cap", () => {
    expect(limitedBy(result, design({}))).toBe("the floor area ratio");
  });

  it("names the road cap for a high-rise design capped below FAR", () => {
    expect(limitedBy(result, design({ gfaCapM2: 30_000, totalGfaM2: 30_000 }))).toBe(
      "the road-width cap on floor area",
    );
  });

  it("names the low-rise size limit for a low-rise design at 9,999 m²", () => {
    expect(limitedBy(result, design({ class: "low", gfaCapM2: 9_999, totalGfaM2: 9_998.5 }))).toBe(
      "the low-rise size limit",
    );
  });

  it("names a zone use test the design stopped at", () => {
    const checklist = [
      { key: "use-hotel", proposed: 80, permitted: 80, note: "Capped at 80 rooms by ข้อ 22: …" },
    ] as unknown as Design["checklist"];
    expect(limitedBy(result, design({ totalGfaM2: 20_000, checklist }))).toBe(
      "the hotel-room cap for this road",
    );
  });

  it("otherwise names the height limit", () => {
    expect(limitedBy(result, design({ totalGfaM2: 40_000 }))).toBe("the height limit");
  });
});
