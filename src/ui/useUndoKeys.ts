// Undo / redo shortcuts for the plot shape (PK-60 AC2): ⌘Z / Ctrl+Z undo, ⇧⌘Z / Ctrl+Shift+Z /
// Ctrl+Y redo. Ignored while typing in a field, where the browser's own text undo applies.
import { useEffect } from "react";
import type { AppStore } from "../state/store.ts";

/** Inputs with no text of their own: the shortcut still undoes the shape there. */
const NOT_TEXT = new Set(["radio", "checkbox", "range", "button", "submit", "reset", "color"]);

/** A field the user types in: the shortcut is its own text undo there. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return !NOT_TEXT.has(target.type);
  return target.isContentEditable || target instanceof HTMLTextAreaElement;
}

/** "undo", "redo", or null for any other key. */
export function undoKeyOf(e: KeyboardEvent): "undo" | "redo" | null {
  if (!(e.metaKey || e.ctrlKey) || e.altKey || isTyping(e.target)) return null;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  if (key === "y" && !e.shiftKey) return "redo";
  return null;
}

export function useUndoKeys(store: AppStore): void {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const action = undoKeyOf(e);
      if (!action) return;
      e.preventDefault();
      store.getState()[action]();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [store]);
}
