// S15 AC2: small sound effects (corner click, floor-landing thunk, pass chime), made with Web
// Audio (no sound files), silent while narration is muted.
import { describe, expect, it, vi } from "vitest";
import { createSfx } from "./sfx.ts";

function fakeAudio(state: AudioContextState = "running") {
  const oscillators: { type: string; start: ReturnType<typeof vi.fn> }[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const resume = vi.fn(() => Promise.resolve());
  let made = 0;
  class FakeContext {
    currentTime = 0;
    state = state;
    destination = {};
    resume = resume;
    constructor() {
      made += 1;
    }
    createOscillator() {
      const o = {
        type: "sine",
        frequency: param(),
        connect: vi.fn((n: unknown) => n),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(o);
      return o;
    }
    createGain() {
      return { gain: param(), connect: vi.fn((n: unknown) => n) };
    }
  }
  return {
    Ctor: FakeContext as unknown as typeof AudioContext,
    oscillators,
    resume,
    made: () => made,
  };
}

describe("createSfx", () => {
  it("plays a click, a thunk and a chime through Web Audio", () => {
    const audio = fakeAudio();
    const sfx = createSfx({ AudioContext: audio.Ctor, muted: () => false });
    sfx.click();
    expect(audio.oscillators).toHaveLength(1);
    sfx.thunk();
    expect(audio.oscillators).toHaveLength(2);
    sfx.chime();
    expect(audio.oscillators.length).toBeGreaterThanOrEqual(4);
    for (const o of audio.oscillators) expect(o.start).toHaveBeenCalled();
    // One context for the page.
    expect(audio.made()).toBe(1);
  });

  it("is silent while narration is muted (AC2: shares narration's mute)", () => {
    const audio = fakeAudio();
    let muted = true;
    const sfx = createSfx({ AudioContext: audio.Ctor, muted: () => muted });
    sfx.click();
    sfx.thunk();
    sfx.chime();
    expect(audio.oscillators).toHaveLength(0);
    // No context is made until a sound actually plays.
    expect(audio.made()).toBe(0);
    muted = false;
    sfx.click();
    expect(audio.oscillators).toHaveLength(1);
  });

  it("resumes a suspended context (autoplay policy) before playing", () => {
    const audio = fakeAudio("suspended");
    const sfx = createSfx({ AudioContext: audio.Ctor, muted: () => false });
    sfx.click();
    expect(audio.resume).toHaveBeenCalled();
  });

  it("does nothing, without throwing, where the browser has no Web Audio", () => {
    const sfx = createSfx({ AudioContext: undefined, muted: () => false });
    expect(() => {
      sfx.click();
      sfx.thunk();
      sfx.chime();
    }).not.toThrow();
  });

  it("goes quiet, without throwing, if the context cannot be made", () => {
    const Broken = function () {
      throw new Error("too many contexts");
    } as unknown as typeof AudioContext;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const sfx = createSfx({ AudioContext: Broken, muted: () => false });
    expect(() => {
      sfx.click();
      sfx.click();
    }).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
