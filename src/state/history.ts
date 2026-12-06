// Undo / redo history (PK-60): a pure reducer over snapshots. The store records a snapshot of
// the plot shape before each shape step and swaps snapshots on undo and redo.

/** Steps kept; the oldest is dropped after this (spec S6 AC1). */
export const MAX_HISTORY = 50;

export interface History<T> {
  /** Oldest first; the last one is what undo brings back. */
  readonly past: readonly T[];
  /** Nearest first: what redo brings back, in order. */
  readonly future: readonly T[];
}

export const EMPTY_HISTORY: History<never> = { past: [], future: [] };

/** A new step from `before`: redo is no longer possible. */
export function record<T>(h: History<T>, before: T): History<T> {
  return { past: [...h.past, before].slice(-MAX_HISTORY), future: [] };
}

/** The state to go back to, and the history with `current` kept for redo; null: nothing to undo. */
export function undo<T>(h: History<T>, current: T): { state: T; history: History<T> } | null {
  if (h.past.length === 0) return null;
  return {
    state: h.past[h.past.length - 1] as T,
    history: { past: h.past.slice(0, -1), future: [current, ...h.future] },
  };
}

/** The state to go forward to, and the history with `current` kept for undo. */
export function redo<T>(h: History<T>, current: T): { state: T; history: History<T> } | null {
  if (h.future.length === 0) return null;
  return {
    state: h.future[0] as T,
    history: { past: [...h.past, current].slice(-MAX_HISTORY), future: h.future.slice(1) },
  };
}
