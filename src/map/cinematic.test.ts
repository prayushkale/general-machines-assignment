// PK-67 cinematic build: one clock for string line → carve → floors one by one → totals.
import { describe, expect, it } from "vitest";
import {
  BUILD_MS,
  buildFrame,
  CARVE_END_MS,
  createBuildClock,
  FLOOR_DROP_MS,
  floorStart,
  orbitBearing,
  skipCamera,
  STRING_END_MS,
} from "./cinematic.ts";

describe("buildFrame (AC2 sequence)", () => {
  it("the whole build takes at most ~3 s", () => {
    expect(BUILD_MS).toBeLessThanOrEqual(3000);
    expect(buildFrame(BUILD_MS, 12).done).toBe(true);
    expect(buildFrame(BUILD_MS - 1, 12).done).toBe(false);
  });

  it("starts with nothing: no string, the air uncarved, no floors, totals at 0", () => {
    const f = buildFrame(0, 3);
    expect(f.string).toBe(0);
    expect(f.carve).toBe(0);
    expect(f.floors).toEqual([0, 0, 0]);
    expect(f.totals).toBe(0);
  });

  it("runs the string line, then the existing carve, then the floors", () => {
    const strung = buildFrame(STRING_END_MS, 3);
    expect(strung.string).toBe(1);
    expect(strung.carve).toBe(0);
    const carved = buildFrame(CARVE_END_MS, 3);
    expect(carved.carve).toBe(1);
    expect(carved.floors.every((p) => p === 0)).toBe(true);
  });

  it("stacks floors one by one, bottom first, each landing before the build ends", () => {
    const n = 8;
    const starts = Array.from({ length: n }, (_, i) => floorStart(i, n));
    expect(starts[0]).toBe(CARVE_END_MS);
    for (let i = 1; i < n; i++) expect(starts[i]).toBeGreaterThan(starts[i - 1] as number);
    expect((starts[n - 1] as number) + FLOOR_DROP_MS).toBeLessThanOrEqual(BUILD_MS);
    // Mid-stack: lower floors have landed further than upper ones.
    const mid = buildFrame((starts[4] as number) + 10, n);
    for (let i = 1; i < n; i++) {
      expect(mid.floors[i]).toBeLessThanOrEqual(mid.floors[i - 1] as number);
    }
    expect(mid.floors[0]).toBe(1);
    expect(mid.floors[n - 1]).toBe(0);
  });

  it("gaps between floors shrink (an eased stagger, not a metronome)", () => {
    const n = 10;
    const gap = (i: number) => floorStart(i + 1, n) - floorStart(i, n);
    expect(gap(0)).toBeGreaterThan(gap(n - 2));
  });

  it("counts the totals up after the floors, finishing with the build", () => {
    const n = 5;
    const lastLanded = floorStart(n - 1, n) + FLOOR_DROP_MS;
    expect(buildFrame(floorStart(n - 1, n), n).totals).toBe(0);
    const late = buildFrame(lastLanded, n);
    expect(late.totals).toBeGreaterThan(0);
    expect(late.totals).toBeLessThan(1);
    expect(buildFrame(BUILD_MS, n).totals).toBe(1);
  });

  it("skipping (an infinite elapsed time) is the final frame", () => {
    const f = buildFrame(Number.POSITIVE_INFINITY, 4);
    expect(f).toEqual({ string: 1, carve: 1, floors: [1, 1, 1, 1], totals: 1, done: true });
  });

  it("a design with no floors still builds and finishes", () => {
    expect(buildFrame(BUILD_MS, 0)).toMatchObject({ floors: [], done: true });
  });
});

describe("orbitBearing (AC2 slow ~15° orbit)", () => {
  it("turns the camera 15° from where it is", () => {
    expect(orbitBearing(0)).toBe(-15);
    expect(orbitBearing(-20)).toBe(-35);
  });
  it("stays within -180..180", () => {
    expect(orbitBearing(-170)).toBe(175);
  });
});

describe("createBuildClock (the build's state across play / tick / skip / drop)", () => {
  function clock(reduced = false) {
    let t = 1000;
    const c = createBuildClock(
      () => t,
      () => reduced,
    );
    return {
      c,
      advance: (ms: number) => {
        t += ms;
      },
    };
  }

  it("reports nothing until a build plays", () => {
    const { c } = clock();
    expect(c.tick(3).state).toBeNull();
    expect(c.frame(3).done).toBe(true);
  });

  it("starts on the first frame drawn, reports playing with the totals, then ready exactly once", () => {
    const { c, advance } = clock();
    c.play("a");
    advance(5000); // time before the first frame does not count
    expect(c.tick(2).state).toEqual({ phase: "playing", totals: 0, key: "a" });
    advance(BUILD_MS);
    expect(c.tick(2).state).toEqual({ phase: "ready", key: "a" });
    expect(c.tick(2).state).toBeNull();
  });

  it("a what-if mid-build keeps the clock: the frame carries on", () => {
    const { c, advance } = clock();
    c.play("a");
    c.tick(2);
    advance(CARVE_END_MS);
    expect(c.frame(2).carve).toBe(1);
    expect(c.playing()).toBe(true);
  });

  it("skip lands the build: the final frame at once, ready on the next tick", () => {
    const { c } = clock();
    c.play("a");
    c.tick(2);
    expect(c.skip()).toBe(true);
    expect(c.frame(2)).toMatchObject({ floors: [1, 1], totals: 1 });
    expect(c.tick(2).state).toEqual({ phase: "ready", key: "a" });
    expect(c.skip()).toBe(false);
  });

  it("replaying mid-build restarts it and reports ready once, for the replay", () => {
    const { c, advance } = clock();
    c.play("a");
    c.tick(1);
    advance(1000);
    c.play("a");
    const states = [c.tick(1).state];
    advance(BUILD_MS);
    states.push(c.tick(1).state, c.tick(1).state);
    expect(states.filter((s) => s?.phase === "ready")).toHaveLength(1);
    expect(states[0]).toMatchObject({ phase: "playing", totals: 0 });
  });

  it("drop (a new place or a cleared plot) ends a build without a ready", () => {
    const { c } = clock();
    c.play("a");
    c.tick(1);
    c.drop();
    expect(c.tick(1).state).toBeNull();
    expect(c.frame(1).done).toBe(true);
  });

  it("reduced motion: lands on the first frame without ever playing", () => {
    const { c } = clock(true);
    c.play("a");
    expect(c.frame(2)).toMatchObject({ floors: [1, 1], done: true });
    expect(c.tick(2).state).toEqual({ phase: "ready", key: "a" });
  });
});

describe("skipCamera (AC3)", () => {
  it("a key lands the camera at the end of its move", () => {
    expect(skipCamera("keydown", false)).toBe("jump");
  });
  it("a press or wheel on the map stops it where it is, so what was grabbed stays put", () => {
    expect(skipCamera("pointerdown", true)).toBe("stop");
    expect(skipCamera("wheel", true)).toBe("stop");
  });
  it("a press or wheel elsewhere (a card, the rail) lands it at the end", () => {
    expect(skipCamera("pointerdown", false)).toBe("jump");
    expect(skipCamera("wheel", false)).toBe("jump");
  });
});
