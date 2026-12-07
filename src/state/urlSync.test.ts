// PK-44 share link (contracts/scenario-link.md): `#s=` carries the PK-58 saved session; the round
// trip is exact; a damaged or tampered link is refused whole (the app then loads the example).
import fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ASSUMPTION_FIELDS, RULESETS, type LngLat, type ZoneCode } from "../domain/index.ts";
import { PRESETS } from "./presets.ts";
import { MAX_PLOT_SPAN_DEG, snapshot, type SavedSession } from "./session.ts";
import { createAppStore } from "./store.ts";
import {
  MAX_LINK_CHARS,
  URL_DELAY_MS,
  consumeStaleHash,
  encodeLink,
  hasPlotToShare,
  linkHash,
  readLink,
  shareUrl,
  syncUrl,
} from "./urlSync.ts";

const now = (cb: () => void) => {
  cb();
};
const presetSession = (id: string) => snapshot(createAppStore(now, id).getState());
const range = (field: string) => {
  const r = ASSUMPTION_FIELDS.find((f) => f.field === field);
  if (!r) throw new Error(`no range for ${field}`);
  return r;
};
// JSON writes -0 as 0; a real plot never has a negative zero.
const coord = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true }).map((n) => (n === 0 ? 0 : n));
const corner = fc.tuple(coord(-180, 180), coord(-90, 90)).map(([a, b]): LngLat => [a, b]);

/** Any valid drawn scenario: random corners, road, zone, type, assumptions, design and view. */
const plotCorner = (origin: LngLat) =>
  fc
    .tuple(coord(0, MAX_PLOT_SPAN_DEG * 0.99), coord(0, MAX_PLOT_SPAN_DEG * 0.99))
    .map(([dx, dy]): LngLat => [origin[0] + dx, origin[1] + dy]);
const drawnSession: fc.Arbitrary<SavedSession> = fc
  .tuple(coord(-179, 179), coord(-89, 89))
  .chain(([lng, lat]) => fc.array(plotCorner([lng, lat]), { minLength: 3, maxLength: 100 }))
  .chain((plot) =>
    fc.record({
      v: fc.constant(1 as const),
      presetId: fc.constant(null),
      plot: fc.constant(plot),
      drawing: fc.constant(null),
      frontageEdge: fc.integer({ min: 0, max: plot.length - 1 }),
      roadWidthM: fc.option(fc.integer({ min: 1, max: 200 })),
      roadWidthSource: fc.constantFrom("preset", "estimate", "user", "unset"),
      zoneOverride: fc.constantFrom(null, ...(Object.keys(RULESETS) as ZoneCode[])),
      nearStation: fc.boolean(),
      stationByUser: fc.boolean(),
      buildingType: fc.constantFrom(
        "office-retail",
        "condo",
        "hotel-retail",
        "retail-leisure",
        "mixed",
        "recommend",
      ),
      assumptions: fc.record(
        {
          efficiency: coord(range("efficiency").min, range("efficiency").max),
          podiumFloors: fc.integer({
            min: range("podiumFloors").min,
            max: range("podiumFloors").max,
          }),
          basementLevels: fc.integer({
            min: range("basementLevels").min,
            max: range("basementLevels").max,
          }),
        },
        { requiredKeys: [] },
      ),
      selectedDesign: fc.constantFrom("slab", "podium-tower", "stepped"),
      showRemoved: fc.boolean(),
      zone: fc.constantFrom(
        { status: "known" as const, code: "พ.5" },
        { status: "outside" as const },
        { status: "unavailable" as const },
      ),
      roadName: fc.option(fc.string({ maxLength: 40 })),
      roadNote: fc.string({ maxLength: 80 }),
      view: fc.constantFrom("plan", "3d"),
      neighbours: fc.constantFrom("solid", "ghost", "off"),
      camera: fc.option(
        fc.record({
          center: corner,
          zoom: coord(0, 24),
          bearing: coord(-360, 360),
          pitch: coord(0, 90),
        }),
      ),
    }),
  ) as fc.Arbitrary<SavedSession>;

describe("encode → decode (AC3)", () => {
  it.each(PRESETS.map((p) => p.id))("is exact for the %s preset", (id) => {
    const s = presetSession(id);
    expect(readLink(linkHash(s))).toEqual({ status: "ok", session: s });
  });

  it("is exact for random valid scenarios", () => {
    fc.assert(
      fc.property(drawnSession, (s) => {
        expect(readLink(linkHash(s))).toEqual({ status: "ok", session: s });
      }),
      { numRuns: 200 },
    );
  });

  it("uses a URL-safe payload with no padding", () => {
    expect(encodeLink(presetSession("ratchadamri"))).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("reading a link (AC2)", () => {
  const good = linkHash(presetSession("ratchadamri"));
  const b64 = (text: string) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(text)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  const silence = () => vi.spyOn(console, "warn").mockImplementation(() => undefined);
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each(["", "#", "#top", "#x=1"])("no share link in %j → none", (hash) => {
    expect(readLink(hash)).toEqual({ status: "none" });
  });

  it.each([
    ["garbage", "#s=garbage"],
    ["empty payload", "#s="],
    ["not base64url", "#s=@@@!!"],
    ["truncated", good.slice(0, good.length - 12)],
    ["not JSON", `#s=${b64("hello")}`],
    ["a future version", `#s=${b64(JSON.stringify({ ...presetSession("ratchadamri"), v: 2 }))}`],
    [
      "road width out of range",
      `#s=${b64(JSON.stringify({ ...presetSession("ratchadamri"), roadWidthM: 999 }))}`,
    ],
    [
      "frontage edge past the corners",
      `#s=${b64(JSON.stringify({ ...presetSession("ratchadamri"), frontageEdge: 40 }))}`,
    ],
    [
      "latitude out of range",
      `#s=${b64(
        JSON.stringify({
          ...presetSession("ratchadamri"),
          presetId: null,
          plot: [
            [100, 95],
            [100.1, 13],
            [100.2, 13],
          ],
        }),
      )}`,
    ],
    [
      "an assumption out of range",
      `#s=${b64(JSON.stringify({ ...presetSession("ratchadamri"), assumptions: { efficiency: 3 } }))}`,
    ],
  ])("%s → unreadable", (_why, hash) => {
    silence();
    expect(readLink(hash)).toEqual({ status: "unreadable" });
  });

  it("a plot far larger than any real lot is refused (it would freeze the engine at boot)", () => {
    silence();
    const huge = (span: number) => {
      const s = presetSession("ratchadamri");
      const [lng, lat] = s.plot[0] ?? [100.5, 13.7];
      return linkHash({
        ...s,
        presetId: null,
        plot: [
          [lng, lat],
          [lng + span, lat],
          [lng + span, lat + span],
          [lng, lat + span],
        ],
        frontageEdge: 0,
      });
    };
    expect(readLink(huge(40))).toEqual({ status: "unreadable" });
    expect(readLink(huge(MAX_PLOT_SPAN_DEG * 1.01))).toEqual({ status: "unreadable" });
    expect(readLink(huge(0.002)).status).toBe("ok");
  });

  it("a payload over 16 KB is refused before it is decoded", () => {
    silence();
    const decode = vi.spyOn(globalThis, "atob");
    expect(readLink(`#s=${"A".repeat(MAX_LINK_CHARS + 1)}`)).toEqual({ status: "unreadable" });
    expect(decode).not.toHaveBeenCalled();
  });
});

describe("shareUrl", () => {
  it("puts the scenario in the fragment of the current page", () => {
    const s = createAppStore(now, "ratchadamri").getState();
    const url = shareUrl(s, "https://example.test/app?x=1#old");
    expect(url).toBe(`https://example.test/app?x=1${linkHash(snapshot(s))}`);
  });

  it("is the bare page when there is no plot", () => {
    const s = createAppStore(now).getState();
    expect(shareUrl(s, "https://example.test/#s=abc")).toBe("https://example.test/");
  });
});

describe("syncUrl (writing rules)", () => {
  afterEach(() => {
    vi.useRealTimers();
    window.history.replaceState(null, "", "/");
  });

  it("rewrites the fragment with replaceState at most once per 500 ms while inputs change", () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/");
    const store = createAppStore(now, "ratchadamri");
    const replace = vi.spyOn(window.history, "replaceState");
    const sync = syncUrl(store, window);
    store.getState().setRoadWidth(20);
    store.getState().setRoadWidth(21);
    store.getState().setRoadWidth(22);
    expect(replace).not.toHaveBeenCalled();
    vi.advanceTimersByTime(URL_DELAY_MS);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe(linkHash(snapshot(store.getState())));
    sync.stop();
  });

  it("flush writes at once (Copy link)", () => {
    vi.useFakeTimers();
    const store = createAppStore(now, "ratchadamri");
    const sync = syncUrl(store, window);
    store.getState().setNearStation(false);
    sync.flush();
    expect(readLink(window.location.hash)).toEqual({
      status: "ok",
      session: snapshot(store.getState()),
    });
    sync.stop();
  });

  it("keeps the link of the plot being redrawn (Draw a plot over an existing plot)", () => {
    vi.useFakeTimers();
    const store = createAppStore(now, "ratchadamri");
    const sync = syncUrl(store, window);
    sync.flush();
    const before = window.location.hash;
    expect(hasPlotToShare(store.getState())).toBe(true);
    store.getState().startDrawing();
    vi.advanceTimersByTime(URL_DELAY_MS);
    expect(hasPlotToShare(store.getState())).toBe(true);
    expect(readLink(window.location.hash)).toEqual({
      status: "ok",
      session: snapshot(store.getState()),
    });
    expect(snapshot(store.getState()).plot).toEqual(
      (readLink(before) as { session: SavedSession }).session.plot,
    );
    sync.stop();
  });

  it("drops the fragment at once when the plot is cleared (Start over then refresh)", () => {
    vi.useFakeTimers();
    const store = createAppStore(now, "ratchadamri");
    const sync = syncUrl(store, window);
    sync.flush();
    store.getState().setNearStation(false);
    sync.flush();
    expect(window.location.hash).not.toBe("");
    store.getState().startOver();
    expect(window.location.hash).toBe("");
    sync.stop();
  });

  it("marks an un-flushed fragment stale on pagehide so reload restores localStorage instead", () => {
    vi.useFakeTimers();
    window.sessionStorage.clear();
    const store = createAppStore(now, "ratchadamri");
    const sync = syncUrl(store, window);
    sync.flush();
    const stale = window.location.hash;
    // Change inside the 500 ms debounce window, then reload fires pagehide.
    store.getState().setNeighbours("ghost");
    window.dispatchEvent(new Event("pagehide"));
    expect(consumeStaleHash(stale, window.sessionStorage)).toBe(true);
    // Consumed once: a later load with the same link is honoured.
    expect(consumeStaleHash(stale, window.sessionStorage)).toBe(false);
    sync.stop();
  });
});
