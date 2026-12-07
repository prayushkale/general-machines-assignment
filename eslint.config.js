import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const PURE =
  "Domain must stay pure (ADR-003): no UI, map, store, I/O, clock or randomness in src/domain.";

/**
 * Domain boundary (ADR-003, plan §Pure deterministic domain boundary).
 * src/domain may import only other src/domain files, clipper2-ts, earcut and valibot.
 */
const domainBoundaryRules = {
  "no-restricted-imports": [
    "error",
    {
      paths: [
        { name: "react", message: PURE },
        { name: "react-dom", message: PURE },
        { name: "maplibre-gl", message: PURE },
        { name: "three", message: PURE },
      ],
      patterns: [
        { group: ["react/*", "react-dom/*", "maplibre-gl/*", "three/*"], message: PURE },
        { group: ["terra-draw*", "zustand*"], message: PURE },
        // Relative escapes out of src/domain into the shell layers…
        { regex: "^(\\.\\./)+(ui|map|state|data)(/|$)", message: PURE },
        // …and the same folders reached through a src/ path.
        { regex: "(^|/)src/(ui|map|state|data)(/|$)", message: PURE },
      ],
    },
  ],
  "no-restricted-globals": [
    "error",
    ...["window", "document", "fetch", "localStorage", "sessionStorage", "navigator"].map(
      (name) => ({ name, message: PURE }),
    ),
  ],
  "no-restricted-properties": [
    "error",
    { object: "Math", property: "random", message: PURE },
    { object: "Date", property: "now", message: PURE },
  ],
  "no-restricted-syntax": [
    "error",
    {
      selector: "NewExpression[callee.name='Date']",
      message: `\`new Date\` reads the clock. ${PURE}`,
    },
  ],
};

export default defineConfig([
  globalIgnores([
    "dist/",
    "coverage/",
    "playwright-report/",
    "test-results/",
    ".wrangler/",
    ".specify/",
    ".workflow/",
    ".claude/",
    ".agents/",
    "docs/",
    "specs/",
    // Deliberately broken; linted only by tests/lint/domain-boundary.test.ts.
    "tests/fixtures/lint/",
  ]),

  // TypeScript: strict, type-aware rules everywhere.
  {
    files: ["**/*.{ts,tsx}"],
    ignores: ["tests/fixtures/lint/**"],
    extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // React shell.
  {
    files: ["src/**/*.tsx"],
    extends: [reactHooks.configs.flat["recommended-latest"]],
    languageOptions: { globals: globals.browser },
  },

  // Plain JS tooling (this file, scripts/): no type info.
  {
    files: ["**/*.{js,mjs}"],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },

  // The pure domain core.
  {
    files: ["src/domain/**/*.ts"],
    rules: domainBoundaryRules,
  },

  // The boundary fixture: lint as if it were domain code, without type info (it imports
  // packages the domain never installs).
  {
    files: ["tests/fixtures/lint/**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: domainBoundaryRules,
  },
]);
