import { defineConfig, devices } from "@playwright/test";

// E2E_PORT lets parallel worktrees run their own preview server (PK-45: lanes shared 4173).
const PORT = Number(process.env["E2E_PORT"]) || 4173;
const BASE_URL = `http://localhost:${String(PORT)}`;
const isCI = Boolean(process.env["CI"]);

// E2E runs against the production build served by `vite preview` (plan §Technical Context).
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm build && pnpm preview --port ${String(PORT)} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !isCI,
    timeout: 120_000,
    // PK-65: a dummy Esri key, so the Map / Satellite toggle is built in every run (CI has no key)
    // and a real one in .env.local is never used. satellite.spec.ts serves the imagery tiles.
    // PK-105: likewise a dummy Maps Embed key; tests/e2e/googleMaps.ts stubs the embed host and can
    // blank the key to run the keyless fallback on the same build.
    env: { VITE_ESRI_KEY: "e2e-dummy-esri-key", VITE_GOOGLE_MAPS_KEY: "e2e-dummy-google-maps-key" },
  },
});
