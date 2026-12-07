// Vitest setup for the domain project (PK-74): replay a property-test failure.
// Every failing fc.assert reports `{ seed, path, endOnFailure }`. Either paste that object into
// the failing fc.assert's options, or rerun the suite on the seed: `FC_SEED=<seed> pnpm test`.
// Test-only: loaded by vitest.config.ts, never imported by domain code.
import fc from "fast-check";

/** FC_SEED as a 32-bit integer; undefined when unset. Throws on anything else. */
export function parseFcSeed(raw: string | undefined): number | undefined {
  const text = raw?.trim() ?? "";
  if (text === "") return undefined;
  const seed = Number(text);
  if (!/^-?\d+$/.test(text) || seed < -(2 ** 31) || seed >= 2 ** 31) {
    throw new Error(
      `FC_SEED must be a 32-bit integer seed from a fast-check report, got "${text}"`,
    );
  }
  return seed;
}

/** Sets FC_SEED as fast-check's global seed, keeping the other global settings. */
export function applyFcSeed(raw: string | undefined): number | undefined {
  const seed = parseFcSeed(raw);
  if (seed !== undefined) fc.configureGlobal({ ...fc.readConfigureGlobal(), seed });
  return seed;
}

const pinned = applyFcSeed(process.env["FC_SEED"]);
// A seed left set in a shell or CI would quietly drop random coverage: say so.
if (pinned !== undefined)
  process.stderr.write(`fast-check: every property runs on FC_SEED=${String(pinned)}\n`);
