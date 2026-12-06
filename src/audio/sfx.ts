// Small sound effects (spec 002 § S15 AC2): a corner click, a floor-landing thunk and a short
// chime when every rule passes. Made with Web Audio oscillators, so there are no sound files to
// load. They share narration's mute (the top bar's one Mute button): `muted` is asked on every
// sound. No context is made until a sound plays; one made before the page's first gesture stays
// suspended, so those sounds are simply not heard.

export interface Sfx {
  click: () => void;
  thunk: () => void;
  chime: () => void;
}

export interface SfxOptions {
  /** `window.AudioContext`; undefined where the browser has none. */
  AudioContext: typeof AudioContext | undefined;
  /** Narration's mute: asked before every sound. */
  muted: () => boolean;
}

/** Quiet under the narration: effects, not music. */
const MASTER = 0.5;
/** Gain ramps cannot reach 0. */
const SILENT = 0.0001;

interface Tone {
  type: OscillatorType;
  /** Start and end pitch, in Hz (a fall gives the thunk its weight). */
  from: number;
  to: number;
  /** Seconds after now. */
  at: number;
  /** Seconds from start to silence. */
  length: number;
  peak: number;
}

export function createSfx({ AudioContext: Ctor, muted }: SfxOptions): Sfx {
  let ctx: AudioContext | null = null;
  /** The context could not be made (too many on the page, or blocked): stay silent. */
  let broken = false;

  const context = (): AudioContext | null => {
    if (ctx || broken || !Ctor) return ctx;
    try {
      ctx = new Ctor();
    } catch (error) {
      broken = true;
      console.warn("[sfx] Web Audio is unavailable; sound effects are off", error);
    }
    return ctx;
  };

  const play = (tones: readonly Tone[]) => {
    if (muted()) return;
    const c = context();
    if (!c) return;
    if (c.state === "suspended") void c.resume().catch(() => undefined);
    const now = c.currentTime;
    for (const t of tones) {
      const start = now + t.at;
      const end = start + t.length;
      const osc = c.createOscillator();
      osc.type = t.type;
      osc.frequency.setValueAtTime(t.from, start);
      osc.frequency.exponentialRampToValueAtTime(t.to, end);
      const gain = c.createGain();
      gain.gain.setValueAtTime(SILENT, start);
      // A 4 ms attack: no click from the gain jumping.
      gain.gain.linearRampToValueAtTime(t.peak * MASTER, start + 0.004);
      gain.gain.exponentialRampToValueAtTime(SILENT, end);
      osc.connect(gain).connect(c.destination);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  };

  return {
    // A survey peg tapped in: short and high.
    click: () => {
      play([{ type: "triangle", from: 2200, to: 1300, at: 0, length: 0.05, peak: 0.22 }]);
    },
    // A floor slab settling: a low falling thump.
    thunk: () => {
      play([{ type: "sine", from: 140, to: 48, at: 0, length: 0.18, peak: 0.5 }]);
    },
    // Two soft rising notes (G5 then D6), the second a little after the first.
    chime: () => {
      play([
        { type: "sine", from: 784, to: 780, at: 0, length: 0.45, peak: 0.16 },
        { type: "sine", from: 1175, to: 1170, at: 0.11, length: 0.6, peak: 0.14 },
      ]);
    },
  };
}
