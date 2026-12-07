// Share link (PK-44, FR-051, contracts/scenario-link.md): `#s=<base64url(utf8(JSON))>` carries
// the PK-58 saved session, checked by the same schema (`checkSession`). The state lives in the
// fragment, so it never reaches the server. A damaged link is refused whole, never half loaded.
import { checkSession, snapshot, type SavedSession } from "./session.ts";
import type { AppState, AppStore } from "./store.ts";

export const LINK_UNREADABLE =
  "This link could not be read. Showing the Ratchadamri example instead.";
/** Longer payloads are refused before decoding (a guard against hostile links). */
export const MAX_LINK_CHARS = 16 * 1024;
/** Rewrite the address bar at most this often while inputs change. */
export const URL_DELAY_MS = 500;
const PREFIX = "#s=";
const LOG = "[link]";
const STALE_HASH_KEY = "bb:stale-hash";

/** True when `hash` was left behind in the address bar while a newer state was flushed to
 * localStorage during `pagehide` (Chromium snapshots the reload URL before `pagehide` runs).
 * Always clears the marker so a later visit with the same link is honoured. */
export function consumeStaleHash(
  hash: string,
  storage: Pick<Storage, "getItem" | "removeItem"> | null,
): boolean {
  if (!storage) return false;
  try {
    const stale = storage.getItem(STALE_HASH_KEY);
    if (stale !== null) storage.removeItem(STALE_HASH_KEY);
    return hash !== "" && stale === hash;
  } catch {
    return false;
  }
}

export type LinkRead =
  { status: "none" } | { status: "ok"; session: SavedSession } | { status: "unreadable" };

/** base64url (no padding) of the session's UTF-8 JSON. */
export function encodeLink(s: SavedSession): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(JSON.stringify(s))) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const linkHash = (s: SavedSession): string => `${PREFIX}${encodeLink(s)}`;

function decodePayload(payload: string): unknown {
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) throw new Error("not base64url");
  const binary = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

/** The share link in a location hash: none (no `#s=`), its scenario, or unreadable. */
export function readLink(hash: string): LinkRead {
  if (!hash.startsWith(PREFIX)) return { status: "none" };
  const payload = hash.slice(PREFIX.length);
  if (payload.length > MAX_LINK_CHARS) {
    console.warn(`${LOG} ignored: longer than ${String(MAX_LINK_CHARS)} characters`);
    return { status: "unreadable" };
  }
  let json: unknown;
  try {
    json = decodePayload(payload);
  } catch (error) {
    console.warn(`${LOG} ignored: not base64url JSON`, error);
    return { status: "unreadable" };
  }
  const session = checkSession(json, LOG);
  return session ? { status: "ok", session } : { status: "unreadable" };
}

/** Is there a plot to share? While a plot is being redrawn, the one it replaces counts (the
 * session's `snapshot` keeps it), so "Draw a plot" does not drop the link. */
export const hasPlotToShare = (state: AppState): boolean =>
  (state.draw.mode === "drawing" && state.drawingOver
    ? state.drawingOver.scenario.plot
    : state.scenario.plot
  ).length > 0;

/** `href` with the state's share link as its fragment; with no plot, the bare page. */
export function shareUrl(state: AppState, href: string): string {
  const url = new URL(href);
  url.hash = hasPlotToShare(state) ? linkHash(snapshot(state)) : "";
  return url.toString().replace(/#$/, "");
}

type UrlWindow = Pick<
  Window,
  "location" | "history" | "addEventListener" | "removeEventListener"
> & { sessionStorage?: Pick<Storage, "setItem" | "removeItem"> };

function clearStale(win: UrlWindow): void {
  try {
    win.sessionStorage?.removeItem(STALE_HASH_KEY);
  } catch {
    // Private mode / blocked storage: ignore.
  }
}

/** Keeps the address bar on the store's share link: rewritten with `replaceState` (no history
 * entries) `URL_DELAY_MS` after the last change, at once when the plot is cleared (so a refresh
 * after "Start over" stays empty) and on `flush` (Copy link). Another link pasted into the
 * address bar of this tab reloads the page, so the boot reads it. */
export function syncUrl(store: AppStore, win: UrlWindow): { flush: () => void; stop: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let written = win.location.hash;
  const write = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    clearStale(win);
    const next = new URL(shareUrl(store.getState(), win.location.href));
    if (next.hash === written) return;
    written = next.hash;
    win.history.replaceState(win.history.state, "", next.pathname + next.search + next.hash);
  };
  const onPageHide = () => {
    const prev = written;
    const next = new URL(shareUrl(store.getState(), win.location.href));
    if (prev !== "" && next.hash !== prev) {
      // Chromium captures the reload URL before pagehide, so replaceState here may not take
      // effect on the reload. Mark `prev` stale so boot prefers the flushed localStorage state.
      try {
        win.sessionStorage?.setItem(STALE_HASH_KEY, prev);
      } catch {
        // Blocked storage: fall back to replaceState only.
      }
      if (timer !== null) clearTimeout(timer);
      timer = null;
      written = next.hash;
      win.history.replaceState(win.history.state, "", next.pathname + next.search + next.hash);
      return;
    }
    write();
  };
  const unsubscribe = store.subscribe((s, prev) => {
    if (!hasPlotToShare(s) && hasPlotToShare(prev)) {
      write();
      return;
    }
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(write, URL_DELAY_MS);
  });
  const onHashChange = () => {
    if (win.location.hash !== written) win.location.reload();
  };
  win.addEventListener("pagehide", onPageHide);
  win.addEventListener("hashchange", onHashChange);
  return {
    flush: write,
    stop: () => {
      if (timer !== null) clearTimeout(timer);
      unsubscribe();
      win.removeEventListener("pagehide", onPageHide);
      win.removeEventListener("hashchange", onHashChange);
    },
  };
}
