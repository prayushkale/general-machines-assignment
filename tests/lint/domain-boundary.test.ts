import { ESLint, type Linter } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

// Proves Story 0 acceptance criterion 2 / ADR-003: the pure domain core cannot reach the UI,
// the map, the store, I/O, the clock or randomness without `pnpm lint` failing.

const FIXTURE = "tests/fixtures/lint/domain-violation.ts";
const CLEAN_DOMAIN_FILE = "src/domain/index.ts";

async function lintFile(file: string): Promise<Linter.LintMessage[]> {
  // `ignore: false` lets us lint the fixture even though `pnpm lint` ignores its folder.
  const eslint = new ESLint({ ignore: false });
  const [result] = await eslint.lintFiles([file]);
  if (!result) throw new Error(`ESLint returned no result for ${file}`);
  return result.messages;
}

describe("domain boundary (ADR-003)", () => {
  let messages: Linter.LintMessage[] = [];

  beforeAll(async () => {
    messages = await lintFile(FIXTURE);
  });

  const forbidden: [label: string, ruleId: string, needle: string][] = [
    ["react", "no-restricted-imports", "'react'"],
    ["maplibre-gl", "no-restricted-imports", "'maplibre-gl'"],
    ["three", "no-restricted-imports", "'three'"],
    ["terra-draw*", "no-restricted-imports", "'terra-draw'"],
    ["zustand*", "no-restricted-imports", "'zustand/vanilla'"],
    ["src/ui", "no-restricted-imports", "'../ui/App'"],
    ["src/map", "no-restricted-imports", "'../map/siteLayers'"],
    ["src/state", "no-restricted-imports", "'../../state/store'"],
    ["src/data", "no-restricted-imports", "'src/data/loader'"],
    ["window", "no-restricted-globals", "'window'"],
    ["document", "no-restricted-globals", "'document'"],
    ["fetch", "no-restricted-globals", "'fetch'"],
    ["localStorage", "no-restricted-globals", "'localStorage'"],
    ["Math.random", "no-restricted-properties", "'Math.random'"],
    ["Date.now", "no-restricted-properties", "'Date.now'"],
    ["new Date", "no-restricted-syntax", "`new Date`"],
  ];

  it.each(forbidden)("reports %s", (_label, ruleId, needle) => {
    const hit = messages.find((m) => m.ruleId === ruleId && m.message.includes(needle));
    expect(hit, `expected ${ruleId} to report ${needle}`).toBeDefined();
    expect(hit?.severity).toBe(2);
  });

  it("leaves a clean domain file without errors", async () => {
    const clean = await lintFile(CLEAN_DOMAIN_FILE);
    expect(clean.filter((m) => m.severity === 2)).toEqual([]);
  });
});
