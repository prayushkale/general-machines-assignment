// Street-level walk mode (PK-66, spec 002 S12): the "Street level" button and, while walking,
// the controls: WASD / arrows walk and turn, Shift goes faster, a drag on the map (or R / F, or the
// look buttons) looks around (PK-103), Esc or "Exit street level" goes back, and the same moves as
// on-screen buttons for touch.
import { useCallback, useEffect, useRef } from "react";
import { walkControlFor, type WalkControl } from "../map/walk.ts";
import styles from "./WalkPad.module.css";

/** A keyboard press on an on-screen button walks or turns for this long. */
const PULSE_MS = 250;

/** In grid order: turn left, forward, turn right on top; back in the middle below. */
const BUTTONS: readonly { control: WalkControl; label: string; glyph: string }[] = [
  { control: "left", label: "Turn left", glyph: "↶" },
  { control: "forward", label: "Walk forward", glyph: "↑" },
  { control: "right", label: "Turn right", glyph: "↷" },
  { control: "back", label: "Walk back", glyph: "↓" },
];

/** Look up and down without dragging (WCAG 2.5.7, PK-103), stacked beside the arrows. */
const LOOK_BUTTONS: readonly { control: WalkControl; label: string; glyph: string }[] = [
  { control: "lookUp", label: "Look up", glyph: "⌃" },
  { control: "lookDown", label: "Look down", glyph: "⌄" },
];

/** Typing in a field (place search, a number box) is not walking. */
function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** A drawer (Rule, Checklist, Assumptions, Ask) is open over the page: its keys, not ours. */
function modalOpen(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null;
}

export function StreetLevelButton({ walking, onClick }: { walking: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles["streetButton"]}
      aria-pressed={walking}
      onClick={onClick}
    >
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <circle cx="10" cy="3.5" r="2" fill="currentColor" />
        <path
          d="M10 7v6M10 13l-3 5M10 13l3 5M6 10.5l4-2.5 4 2.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      Street level
    </button>
  );
}

export function WalkPad({
  onHold,
  onExit,
}: {
  onHold: (control: WalkControl, down: boolean) => void;
  onExit: () => void;
}) {
  // The latest callbacks, read through refs so the listeners are added once.
  const hold = useRef(onHold);
  const exit = useRef(onExit);
  useEffect(() => {
    hold.current = onHold;
    exit.current = onExit;
  });
  const held = useRef(new Set<WalkControl>());
  const pulses = useRef(new Set<number>());
  const exitButton = useRef<HTMLButtonElement>(null);

  const press = useCallback((control: WalkControl) => {
    if (held.current.has(control)) return; // key repeat
    held.current.add(control);
    hold.current(control, true);
  }, []);
  const release = useCallback((control: WalkControl) => {
    if (held.current.delete(control)) hold.current(control, false);
  }, []);

  useEffect(() => {
    // Focus moves to the pad, and back to where it was (the Street level button) afterwards.
    const before = document.activeElement;
    exitButton.current?.focus();
    const releaseAll = () => {
      for (const control of [...held.current]) release(control);
    };
    const keyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      if (typing(e.target) || modalOpen()) return;
      const control = walkControlFor(e.code);
      if (!control) return;
      // Arrows would scroll the page.
      e.preventDefault();
      if (control === "exit") exit.current();
      else press(control);
      // Shift already down when the walk began (modifiers do not repeat), or let go of one of two:
      // every walk key, repeats included, says whether Shift is down.
      if (control !== "exit" && control !== "sprint") {
        if (e.shiftKey) press("sprint");
        else release("sprint");
      }
    };
    const keyUp = (e: KeyboardEvent) => {
      const control = walkControlFor(e.code);
      if (control && control !== "exit") release(control);
    };
    const timers = pulses.current;
    // Capture: seen before a drawer's own Esc handler closes it (and so still sees it open).
    window.addEventListener("keydown", keyDown, true);
    window.addEventListener("keyup", keyUp, true);
    window.addEventListener("blur", releaseAll);
    return () => {
      window.removeEventListener("keydown", keyDown, true);
      window.removeEventListener("keyup", keyUp, true);
      window.removeEventListener("blur", releaseAll);
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
      releaseAll();
      const now = document.activeElement;
      if (before instanceof HTMLElement && before.isConnected && (!now || now === document.body)) {
        before.focus();
      }
    };
  }, [press, release]);

  const padButton = ({ control, label, glyph }: (typeof BUTTONS)[number]) => (
    <button
      key={control}
      type="button"
      className={styles["padButton"]}
      data-control={control}
      aria-label={label}
      title={label}
      onPointerDown={(e) => {
        // Capture, so the release counts even off the button.
        if (typeof e.currentTarget.setPointerCapture === "function") {
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        press(control);
      }}
      onPointerUp={() => {
        release(control);
      }}
      onPointerCancel={() => {
        release(control);
      }}
      onLostPointerCapture={() => {
        release(control);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
      onClick={(e) => {
        // A keyboard press (detail 0) takes a short step; a pointer already walked.
        if (e.detail !== 0) return;
        press(control);
        const id = window.setTimeout(() => {
          pulses.current.delete(id);
          release(control);
        }, PULSE_MS);
        pulses.current.add(id);
      }}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  );

  return (
    <div className={styles["pad"]} role="group" aria-label="Street level controls">
      <p className={styles["hint"]}>
        <span className={styles["keys"]}>
          W A S D or arrows to walk · Shift to go faster · drag or R / F to look around · Esc to
          exit
        </span>
        <span className={styles["touch"]}>Hold the arrows to walk · drag to look around</span>
      </p>
      <div className={styles["row"]}>
        <div className={styles["dpad"]}>{BUTTONS.map(padButton)}</div>
        <div className={styles["look"]}>{LOOK_BUTTONS.map(padButton)}</div>
        <button
          ref={exitButton}
          type="button"
          className={styles["exitButton"]}
          onClick={() => {
            exit.current();
          }}
        >
          Exit street level
        </button>
      </div>
    </div>
  );
}
