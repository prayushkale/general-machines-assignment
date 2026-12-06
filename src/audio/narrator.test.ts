import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildLine, plotLine, promptLine } from "./lines.ts";
import { createNarrator, MUTE_KEY, pickVoice, type SpeechPort } from "./narrator.ts";

/** A stand-in for SpeechSynthesisUtterance: jsdom has none. */
class FakeUtterance {
  voice: SpeechSynthesisVoice | null = null;
  lang = "";
  rate = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onboundary: ((e: { charIndex: number }) => void) | null = null;
  constructor(public text: string) {}
}

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

function fakeSynth(voices: SpeechSynthesisVoice[] = [voice("Samantha", "en-US")]) {
  const spoken: FakeUtterance[] = [];
  const synth: SpeechPort & { spoken: FakeUtterance[]; current: () => FakeUtterance | undefined } =
    {
      spoken,
      current: () => spoken.at(-1),
      speak: vi.fn((u: SpeechSynthesisUtterance) => {
        spoken.push(u as unknown as FakeUtterance);
      }),
      // Like Chrome: cancelling ends the utterance that is speaking.
      cancel: vi.fn(() => {
        spoken.at(-1)?.onend?.();
      }),
      getVoices: () => voices,
    };
  return synth;
}

function memoryStorage(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  };
}

const PLOT = plotLine({
  areaM2: 6400,
  zone: { code: "พ.5", name: "Commercial (x)", whatIf: false, outside: false },
  roadName: "Ratchadamri Rd",
  roadWidthM: 30,
});
const BUILD = buildLine({
  buildingType: "Office over retail",
  typology: "Slab",
  feasible: true,
  floorsAbove: 20,
  totalGfaM2: 30_000,
  gfaCapM2: 38_400,
  limitedBy: "the height limit",
});

function setup(
  opts: { storage?: ReturnType<typeof memoryStorage>; synth?: SpeechPort | null } = {},
) {
  const target = new EventTarget();
  const synth = opts.synth === undefined ? fakeSynth() : opts.synth;
  const narrator = createNarrator({
    synth,
    Utterance: FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
    storage: opts.storage ?? memoryStorage(),
    gestureTarget: target,
  });
  const gesture = () => target.dispatchEvent(new Event("pointerdown"));
  return { narrator, synth, gesture };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("narrator (S14 AC1, AC3)", () => {
  it("is on by default and waits for the first user gesture before speaking", () => {
    const { narrator, synth, gesture } = setup();
    expect(narrator.get().muted).toBe(false);
    narrator.say(PLOT);
    expect(synth?.speak).not.toHaveBeenCalled();
    expect(narrator.get().caption).toBeNull();
    gesture();
    expect(synth?.speak).toHaveBeenCalledTimes(1);
  });

  it("speaks the speech text with the best English voice", () => {
    const synth = fakeSynth([
      voice("Thai", "th-TH"),
      voice("Fred", "en-US"),
      voice("Google UK English Female", "en-GB", false),
    ]);
    const { narrator, gesture } = setup({ synth });
    gesture();
    narrator.say(PLOT);
    const u = synth.current();
    expect(u?.text).toContain("a commercial zone");
    expect(u?.voice?.name).toBe("Google UK English Female");
  });

  it("shows the caption when speech starts and reveals phrases as they are spoken", () => {
    const { narrator, synth, gesture } = setup();
    gesture();
    narrator.say(PLOT);
    const u = (synth as ReturnType<typeof fakeSynth>).current();
    expect(narrator.get().caption).toBeNull();
    u?.onstart?.();
    const caption = narrator.get().caption;
    expect(caption?.phrases.join(" ")).toMatch(/^Plot chosen: 6,400 square metres,/);
    expect(caption?.reached).toBe(0);
    // A word boundary in the last phrase of the speech text.
    u?.onboundary?.({ charIndex: u.text.length - 3 });
    expect(narrator.get().caption?.reached).toBe((caption?.phrases.length ?? 0) - 1);
    u?.onend?.();
    expect(narrator.get().caption?.reached).toBe(caption?.phrases.length);
    vi.advanceTimersByTime(10_000);
    expect(narrator.get().caption).toBeNull();
  });

  it("queues the building line behind the plot line, but a new plot line interrupts", () => {
    const { narrator, synth, gesture } = setup();
    const fake = synth as ReturnType<typeof fakeSynth>;
    gesture();
    narrator.say(PLOT);
    fake.current()?.onstart?.();
    narrator.say(BUILD);
    expect(fake.spoken).toHaveLength(1);
    fake.current()?.onend?.();
    expect(fake.spoken).toHaveLength(2);
    expect(fake.current()?.text).toMatch(/^Building ready/);
    narrator.say(PLOT);
    expect(fake.cancel).toHaveBeenCalled();
    expect(fake.spoken).toHaveLength(3);
    expect(fake.current()?.text).toMatch(/^Plot chosen/);
  });

  it("a newer line of the same kind replaces the one speaking", () => {
    const { narrator, synth, gesture } = setup();
    const fake = synth as ReturnType<typeof fakeSynth>;
    gesture();
    narrator.say(promptLine("road-edge"));
    narrator.say(promptLine("road-width"));
    expect(fake.spoken).toHaveLength(2);
    expect(fake.current()?.text).toMatch(/^Set the road width/);
  });

  it("muted: captions only, at once, and the mute is saved", () => {
    const storage = memoryStorage();
    const { narrator, synth } = setup({ storage });
    narrator.setMuted(true);
    expect(storage.getItem(MUTE_KEY)).toBe("muted");
    narrator.say(PLOT);
    expect(synth?.speak).not.toHaveBeenCalled();
    const caption = narrator.get().caption;
    expect(caption?.reached).toBe(caption?.phrases.length);
    vi.advanceTimersByTime(20_000);
    expect(narrator.get().caption).toBeNull();
  });

  it("muting stops the speech that is playing", () => {
    const { narrator, synth, gesture } = setup();
    gesture();
    narrator.say(PLOT);
    narrator.setMuted(true);
    expect(synth?.cancel).toHaveBeenCalled();
  });

  it("starts muted when the saved choice says so, and unmuting saves it", () => {
    const storage = memoryStorage({ [MUTE_KEY]: "muted" });
    const { narrator } = setup({ storage });
    expect(narrator.get().muted).toBe(true);
    narrator.setMuted(false);
    expect(storage.getItem(MUTE_KEY)).toBe("on");
  });

  it("without speech synthesis it still shows captions", () => {
    const { narrator, gesture } = setup({ synth: null });
    gesture();
    narrator.say(BUILD);
    expect(narrator.get().caption?.phrases[0]).toMatch(/^Building ready/);
  });

  it("notifies subscribers and stops listening after dispose", () => {
    const { narrator, synth, gesture } = setup();
    const listener = vi.fn();
    const off = narrator.subscribe(listener);
    narrator.setMuted(true);
    expect(listener).toHaveBeenCalled();
    off();
    narrator.dispose();
    narrator.setMuted(false);
    gesture();
    narrator.say(PLOT);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(synth?.speak).not.toHaveBeenCalled();
  });
});

describe("pickVoice", () => {
  it("prefers a natural / Google English voice, then en-US / en-GB, then any English", () => {
    expect(
      pickVoice([voice("Fred", "en-US"), voice("Microsoft Aria Online (Natural)", "en-US")])?.name,
    ).toBe("Microsoft Aria Online (Natural)");
    expect(pickVoice([voice("Karen", "en-AU"), voice("Daniel", "en-GB")])?.name).toBe("Daniel");
    expect(pickVoice([voice("Thai", "th-TH"), voice("Karen", "en-AU")])?.name).toBe("Karen");
    expect(pickVoice([voice("Thai", "th-TH")])).toBeNull();
  });
});
