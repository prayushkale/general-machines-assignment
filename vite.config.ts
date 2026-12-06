import react from "@vitejs/plugin-react";
import { defineConfig, type Connect, type Plugin } from "vite";

/**
 * `pnpm dev` and `vite preview` have no Worker (ADR-006), so answer its availability check
 * truthfully, "off", instead of a 404 the browser logs as a console error. `pnpm preview:cf`
 * runs the real Worker.
 */
function noAiWorker(): Plugin {
  const off: Connect.NextHandleFunction = (req, res, next) => {
    if (req.url !== "/api/ai" || req.method !== "GET") {
      next();
      return;
    }
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ enabled: false }));
  };
  return {
    name: "no-ai-worker",
    configureServer: (server) => {
      server.middlewares.use(off);
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(off);
    },
  };
}

export default defineConfig({
  plugins: [react(), noAiWorker()],
  build: {
    target: "es2023",
    sourcemap: true,
  },
});
