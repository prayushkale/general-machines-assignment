// S14 AC2: what the narration says, and when, read from the app store's changes.
import { describe, expect, it } from "vitest";
import { captionOf, type Line } from "../audio/lines.ts";
import { toLngLat, type LngLat, type Vec2 } from "../domain/index.ts";
import { PRESETS } from "../state/presets.ts";
import { createAppStore } from "../state/store.ts";
import { buildCue, subscribeCues } from "./narrationCues.ts";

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
  subscribeCues(store, (line) => cues.push(line));
  const said = () => cues.map(captionOf);
  return { store, flush, said };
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
      prefill: { roadWidthM: null, source: "unset", note: "No road nearby" },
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
      prefill: { roadWidthM: null, source: "unset", note: "No road nearby" },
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
    store.getState().setNearStation(true);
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
    const { store, flush } = setup();
    const preset = PRESETS[0];
    if (!preset) throw new Error("no preset");
    store.getState().setPreset(preset.id);
    flush();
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
