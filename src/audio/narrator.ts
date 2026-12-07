// The narrator (spec 002 § S14): speaks lines with the browser's Web Speech API and keeps the
// caption in step with the speech (AC1). Muted by default (spec 003 S17): only a saved "on"
// starts unmuted, so blocked storage means muted on every visit. Unmuted, it stays silent until
// the first user gesture (browsers refuse speech before one); the choice is saved in
// localStorage (S14 AC3). Muted, or without speech synthesis, every line still shows as a
// caption. Framework-free; the UI subscribes.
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
  /** Stops speech, drops what is queued and hides the caption (the plot it was about is gone). */
  hush: () => void;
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

/** Events that give the page user activation (HTML spec); `pointerdown` does only for a mouse,
 * so a touch would unlock too early and the browser would refuse the speech. */
const GESTURES = ["click", "keydown", "touchend"] as const;
/** How long a caption stays after its speech ends. */
const LINGER_MS = 2500;
/** Speech that has not started by then shows its caption anyway. */
const START_WAIT_MS = 1500;
/** Speaking rate used to reveal phrases when the voice sends no word boundaries (Chrome's
 * network voices): about 170 words a minute. */
const CHARS_PER_MS = 0.014;
const TICK_MS = 200;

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
  /** Muted unless the visitor turned sound on before (S17 AC1, AC4, AC5). */
  const read = () => {
    try {
      return storage?.getItem(MUTE_KEY) !== "on";
    } catch {
      return true;
    }
  };
  let state: NarratorState = { muted: read(), caption: null };
  let unlocked = false;
  let disposed = false;
  let queue: Line[] = [];
  /** The line being spoken and how to stop its timers. */
  let current: { line: Line; u: SpeechSynthesisUtterance; stopTimers: () => void } | null = null;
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
  /** Shows the whole caption, then lets it go. */
  const finishCaption = (ms: number) => {
    const c = state.caption;
    if (!c) return;
    reach(c.id, c.phrases.length);
    hideAfter(ms);
  };

  /** Stops the line being spoken; its end / error callbacks then do nothing. */
  const interrupt = () => {
    if (!current) return;
    current.stopTimers();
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
    const phraseAt = (charIndex: number) =>
      Math.max(
        0,
        starts.findLastIndex((s) => s <= charIndex),
      );
    let shown: number | null = null;
    let boundaries = false;
    let tick: ReturnType<typeof setInterval> | undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const stopTimers = () => {
      clearInterval(tick);
      for (const t of timers) clearTimeout(t);
    };
    const end = (spoken: boolean) => {
      if (current?.u !== u) return;
      stopTimers();
      current = null;
      if (shown === null) {
        // Never started (no voice, or the browser refused): still show the words.
        showCaption(line, line.phrases.length);
        hideAfter(readMs(line));
      } else {
        reach(shown, line.phrases.length);
        hideAfter(spoken ? LINGER_MS : readMs(line));
      }
      pump();
    };
    /** Shows the caption as speech starts; returns its id (null if this line is no longer on). */
    const start = (): number | null => {
      if (current?.u !== u) return null;
      if (shown !== null) return shown;
      const id = showCaption(line, 0);
      shown = id;
      const began = Date.now();
      // No word boundaries (Chrome's network voices send none): reveal by the expected pace.
      tick = setInterval(() => {
        if (!boundaries) reach(id, phraseAt((Date.now() - began) * CHARS_PER_MS));
      }, TICK_MS);
      return id;
    };
    current = { line, u, stopTimers };
    u.onstart = () => {
      start();
    };
    u.onboundary = (e) => {
      if (current?.u !== u || shown === null) return;
      boundaries = true;
      reach(shown, phraseAt(e.charIndex));
    };
    u.onend = () => {
      end(true);
    };
    u.onerror = (e) => {
      if (e.error !== "interrupted" && e.error !== "canceled") {
        console.warn(`[narration] speech failed (${e.error}); showing the caption only`);
      }
      end(false);
    };
    // A stuck engine must not stall narration: start the caption, then give up on the speech.
    timers.push(
      setTimeout(() => {
        if (shown !== null) return;
        const id = start();
        if (id !== null) reach(id, line.phrases.length);
      }, START_WAIT_MS),
      setTimeout(
        () => {
          if (current?.u !== u) return;
          interrupt();
          if (shown !== null) {
            reach(shown, line.phrases.length);
            hideAfter(LINGER_MS);
          }
          pump();
        },
        START_WAIT_MS + text.length / CHARS_PER_MS + 4000,
      ),
    );
    synth.speak(u);
  };

  const pump = () => {
    if (disposed || current || !unlocked || !canSpeak()) return;
    const next = queue.shift();
    if (next) speak(next);
  };

  /** iOS allows speech only after a speak() inside a gesture: say nothing, silently, now. */
  const prime = () => {
    if (current || queue.length > 0 || !canSpeak() || !synth || !Utterance) return;
    const u = new Utterance("");
    u.volume = 0;
    synth.speak(u);
  };

  const unlock = () => {
    unlocked = true;
    for (const g of GESTURES) gestureTarget?.removeEventListener(g, unlock, true);
    prime();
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
    hush() {
      queue = [];
      interrupt();
      clearTimeout(hideTimer);
      if (state.caption) set({ caption: null });
    },
    setMuted(muted) {
      if (disposed || muted === state.muted) return;
      try {
        storage?.setItem(MUTE_KEY, muted ? "muted" : "on");
      } catch (error) {
        console.warn("[narration] could not save the mute choice; it lasts for this visit", error);
      }
      if (muted) {
        queue = [];
        interrupt();
        // The line cut off mid-way: show all of it, then let it go.
        finishCaption(LINGER_MS);
      }
      set({ muted });
      // Unmuting is a click: prime there too, for a visit that began muted.
      if (!muted && unlocked) prime();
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
