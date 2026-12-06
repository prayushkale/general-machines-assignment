import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import { startSession } from "./state/session.ts";
import { App } from "./ui/App.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

// The last session (plot, settings, view) is restored and saved as it changes (PK-58).
const { store, startOver } = startSession(window.localStorage);

createRoot(root).render(
  <StrictMode>
    <App store={store} onStartOver={startOver} />
  </StrictMode>,
);
