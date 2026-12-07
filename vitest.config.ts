import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

// Three test projects, one per environment (plan §Testing Strategy):
// - domain: pure core, plain Node. No DOM exists here, so accidental DOM use fails (ADR-003).
// - ui: React components, the map glue (src/map, against a fake map) and narration (src/audio) in jsdom.
// - data: site-data schemas, loaders and the committed snapshot (manifest, privacy), plain Node.
// - worker: the /api/ai Cloudflare Worker (PK-70), plain Node with Request/Response globals.
// - tooling: repo-level checks (ESLint domain boundary, snapshot script transforms), plain Node.
// The G11 speed gate (*.speed.test.ts) runs alone, after this suite: `pnpm test:speed`
// (vitest.speed.config.ts). Timed next to the other test files it measures their load, not ours.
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
          exclude: [...configDefaults.exclude, "src/domain/**/*.speed.test.ts"],
          // Replay a property failure: FC_SEED=<seed from the report> pnpm test (PK-74).
          setupFiles: ["src/domain/fastCheck.setup.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "ui",
          environment: "jsdom",
          include: [
            "src/ui/**/*.test.{ts,tsx}",
            "src/state/**/*.test.ts",
            "src/map/**/*.test.ts",
            "src/audio/**/*.test.ts",
            "src/workers/**/*.test.ts",
          ],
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
          name: "worker",
          environment: "node",
          include: ["worker/**/*.test.ts"],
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
