import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import { createAppStore } from "./state/store.ts";
import { App } from "./ui/App.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("index.html is missing #root");

const store = createAppStore();

createRoot(root).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
