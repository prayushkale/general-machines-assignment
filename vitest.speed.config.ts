import { defineConfig } from "vitest/config";

// Contract G11 speed gate (Stage 9 C2): one file at a time, after `pnpm test`, so the timings
// measure the domain and not the other test files' load. Run with `pnpm test:speed`.
export default defineConfig({
  test: {
    name: "speed",
    environment: "node",
    include: ["src/domain/**/*.speed.test.ts"],
    fileParallelism: false,
  },
});
