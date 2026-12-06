import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Three test projects, one per environment (plan §Testing Strategy):
// - domain: pure core, plain Node. No DOM exists here, so accidental DOM use fails (ADR-003).
// - ui: React components and the map glue (src/map, against a fake map) in jsdom.
// - data: site-data schemas, loaders and the committed snapshot (manifest, privacy), plain Node.
// - tooling: repo-level checks (ESLint domain boundary, snapshot script transforms), plain Node.
export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "domain",
          environment: "node",
          include: ["src/domain/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["src/ui/**/*.test.{ts,tsx}", "src/state/**/*.test.ts", "src/map/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "data",
          environment: "node",
          include: ["src/data/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "tooling",
          environment: "node",
          include: ["tests/lint/**/*.test.ts", "scripts/**/*.test.ts"],
          // Typed linting spins up the TypeScript program; give it room on cold CI runners.
          testTimeout: 60_000,
        },
      },
    ],
    benchmark: {
      include: ["src/domain/**/*.bench.ts"],
    },
  },
});
