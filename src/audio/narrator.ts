// The narrator (spec 002 § S14): speaks lines with the browser's Web Speech API and keeps the
// caption in step with the speech (AC1). On by default, silent until the first user gesture
// (browsers refuse speech before one), mute saved in localStorage (AC3). Muted, or without
// speech synthesis, every line still shows as a caption. Framework-free; the UI subscribes.
import { speechOf, type Line } from "./lines.ts";

/** "muted" or "on". */
export const MUTE_KEY = "bb:narration:v1";

export type SpeechPort = Pick<SpeechSynthesis, "speak" | "cancel" | "getVoices">;

export interface Caption {
  /** Changes with every line shown, so the UI can restart its reveal. */
  id: number;
  phrases: readonly string[];
  /** The phrase being spoken (phrases up to it are shown in full); phrases.length once the
   * whole line has been spoken or is shown without speech. */
  reached: number;
}

export interface NarratorState {
  muted: boolean;
  caption: Caption | null;
}

export interface Narrator {
  get: () => NarratorState;
  subscribe: (listener: () => void) => () => void;
  say: (line: Line) => void;
  setMuted: (muted: boolean) => void;
  dispose: () => void;
}

export interface NarratorOptions {
  /** `window.speechSynthesis`; null where the browser has none. */
  synth: SpeechPort | null;
  Utterance?: typeof SpeechSynthesisUtterance | undefined;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
  /** Where the first pointer / key press is heard (the window). */
  gestureTarget?: EventTarget | null;
}

const GESTURES = ["pointerdown", "keydown", "touchend"] as const;
/** How long a caption stays after its speech ends. */
const LINGER_MS = 2500;

/** Reading time for a caption shown without speech. */
const readMs = (line: Line) => {
  const words = line.phrases.reduce((sum, p) => sum + p.caption.split(/\s+/).length, 0);
  return Math.min(9000, Math.max(3500, words * 330));
};

/** The best available English voice: a natural / neural / Google one, then US or UK English,
 * then any English; null when there is none (the browser's default is used). */
export function pickVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const v of voices) {
    if (!/^en([-_]|$)/i.test(v.lang)) continue;
    const score =
      (/natural|neural|premium|enhanced|google/i.test(v.name) ? 4 : 0) +
      (/^en[-_](us|gb)/i.test(v.lang) ? 2 : 0) +
      (v.default ? 1 : 0);
    if (score > bestScore) [best, bestScore] = [v, score];
  }
  return best;
}

export function createNarrator({
  synth,
  Utterance: givenUtterance,
  storage = null,
  gestureTarget = null,
}: NarratorOptions): Narrator {
  // jsdom and some browsers have no SpeechSynthesisUtterance, whatever lib.dom says.
  const Utterance =
    givenUtterance ??
    (globalThis as { SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance })
      .SpeechSynthesisUtterance;
  const read = () => {
    try {
      return storage?.getItem(MUTE_KEY) === "muted";
    } catch {
      return false;
    }
  };
  let state: NarratorState = { muted: read(), caption: null };
  let unlocked = false;
  let disposed = false;
  let queue: Line[] = [];
  let current: { line: Line; u: SpeechSynthesisUtterance } | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let captionId = 0;
  const listeners = new Set<() => void>();

  const set = (patch: Partial<NarratorState>) => {
    state = { ...state, ...patch };
    for (const l of listeners) l();
  };
  const canSpeak = () => synth !== null && Utterance !== undefined && !state.muted;

  const showCaption = (line: Line, reached: number): number => {
    clearTimeout(hideTimer);
    captionId += 1;
    set({ caption: { id: captionId, phrases: line.phrases.map((p) => p.caption), reached } });
    return captionId;
  };
  const reach = (id: number, reached: number) => {
    const c = state.caption;
    if (c?.id === id && reached > c.reached) set({ caption: { ...c, reached } });
  };
  const hideAfter = (ms: number) => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      set({ caption: null });
    }, ms);
  };

  /** Stops the line being spoken; its end / error callbacks then do nothing. */
  const interrupt = () => {
    if (!current) return;
    current = null;
    synth?.cancel();
  };

  const speak = (line: Line) => {
    if (!synth || !Utterance) return;
    const text = speechOf(line);
    const u = new Utterance(text);
    const voice = pickVoice(synth.getVoices());
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-US";
    // Where each phrase starts in the spoken text, for the word-boundary events.
    const starts: number[] = [];
    let at = 0;
    for (const p of line.phrases) {
      starts.push(at);
      at += p.speech.length + 1;
    }
    let shown: number | null = null;
    current = { line, u };
    u.onstart = () => {
      if (current?.u === u) shown = showCaption(line, 0);
    };
    u.onboundary = (e) => {
      if (current?.u !== u || shown === null) return;
      const index = starts.findLastIndex((s) => s <= e.charIndex);
      reach(shown, Math.max(0, index));
    };
    u.onend = u.onerror = () => {
      if (current?.u !== u) return;
      current = null;
      if (shown === null) {
        // Never started (no voice, or the browser refused): still show the words.
        showCaption(line, line.phrases.length);
        hideAfter(readMs(line));
      } else {
        reach(shown, line.phrases.length);
        hideAfter(LINGER_MS);
      }
      pump();
    };
    synth.speak(u);
  };

  const pump = () => {
    if (disposed || current || !unlocked || !canSpeak()) return;
    const next = queue.shift();
    if (next) speak(next);
  };

  const unlock = () => {
    unlocked = true;
    for (const g of GESTURES) gestureTarget?.removeEventListener(g, unlock, true);
    pump();
  };
  for (const g of GESTURES) gestureTarget?.addEventListener(g, unlock, true);

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    say(line) {
      if (disposed) return;
      if (!canSpeak()) {
        showCaption(line, line.phrases.length);
        hideAfter(readMs(line));
        return;
      }
      // A new plot makes everything pending stale; otherwise a newer line of a kind replaces
      // the older one, and a different kind waits its turn (the building after the plot).
      queue = line.kind === "plot" ? [line] : [...queue.filter((l) => l.kind !== line.kind), line];
      if (current && (line.kind === "plot" || current.line.kind === line.kind)) interrupt();
      pump();
    },
    setMuted(muted) {
      if (disposed || muted === state.muted) return;
      try {
        storage?.setItem(MUTE_KEY, muted ? "muted" : "on");
      } catch {
        // Private mode / storage full: the choice lasts for this visit only.
      }
      if (muted) {
        queue = [];
        interrupt();
      }
      set({ muted });
    },
    dispose() {
      disposed = true;
      for (const g of GESTURES) gestureTarget?.removeEventListener(g, unlock, true);
      clearTimeout(hideTimer);
      queue = [];
      interrupt();
      listeners.clear();
    },
  };
}
