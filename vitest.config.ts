import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Three test projects, one per environment (plan §Testing Strategy):
// - domain: pure core, plain Node. No DOM exists here, so accidental DOM use fails (ADR-003).
// - ui: React components in jsdom.
// - tooling: repo-level checks (e.g. the ESLint domain boundary), plain Node.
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
          include: ["src/ui/**/*.test.{ts,tsx}", "src/state/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "tooling",
          environment: "node",
          include: ["tests/lint/**/*.test.ts"],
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
