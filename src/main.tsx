import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import { EXAMPLE_PRESET_ID } from "./state/presets.ts";
import { browserFrame } from "./state/scheduler.ts";
import { SESSION_KEY, browserStorage, startSession } from "./state/session.ts";
import { LINK_UNREADABLE, consumeStaleHash, readLink, shareUrl, syncUrl } from "./state/urlSync.ts";
import { App } from "./ui/App.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

function browserSessionStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

const storage = browserStorage();
const hasSavedSession = (() => {
  try {
    return storage?.getItem(SESSION_KEY) !== null && storage !== null;
  } catch {
    return false;
  }
})();

// A share link (PK-44) replaces the saved session; a damaged one loads the Ratchadamri example
// with a notice. Otherwise the last session (plot, settings, view) is restored (PK-58).
// If the hash was an un-flushed fragment from this tab before a reload AND a saved session exists
// in localStorage, prefer the flushed localStorage session instead of rolling back the last edit.
const isStaleHash = consumeStaleHash(window.location.hash, browserSessionStorage());
const link =
  isStaleHash && hasSavedSession ? { status: "none" as const } : readLink(window.location.hash);
const { store, startOver, restoreFailed } = startSession(
  storage,
  browserFrame,
  link.status === "ok"
    ? { saved: link.session }
    : link.status === "unreadable"
      ? { presetId: EXAMPLE_PRESET_ID }
      : null,
);
// A link that passed the checks but still failed to restore is damaged too (the example loaded).
const unreadable = link.status === "unreadable" || (link.status === "ok" && restoreFailed);
// The address bar keeps the current scenario's link (a damaged one is replaced at once).
const url = syncUrl(store, window);
url.flush();

createRoot(root).render(
  <StrictMode>
    <App
      store={store}
      onStartOver={startOver}
      shareLink={() => {
        url.flush();
        return shareUrl(store.getState(), window.location.href);
      }}
      notice={unreadable ? LINK_UNREADABLE : null}
    />
  </StrictMode>,
);
