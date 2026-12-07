// PK-74: a property-test failure must be replayable. fast-check reports `{ seed, path }` on every
// failure; FC_SEED=<seed> pnpm test reruns the whole suite on that seed (fastCheck.setup.ts).
import fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { applyFcSeed, parseFcSeed } from "./fastCheck.setup.ts";

describe("FC_SEED parsing", () => {
  it("is unset when FC_SEED is missing or blank", () => {
    expect(parseFcSeed(undefined)).toBeUndefined();
    expect(parseFcSeed("")).toBeUndefined();
    expect(parseFcSeed("  ")).toBeUndefined();
  });

  it("accepts the 32-bit integers fast-check reports, negative ones too", () => {
    expect(parseFcSeed("942239845")).toBe(942239845);
    expect(parseFcSeed(" -1819918769 ")).toBe(-1819918769);
  });

  it("rejects anything that is not a 32-bit integer instead of silently running a random seed", () => {
    for (const bad of ["abc", "1.5", "12abc", "0x10", "2147483648", "-2147483649"]) {
      expect(() => parseFcSeed(bad)).toThrow(/FC_SEED/);
    }
  });
});

describe("seed replay", () => {
  const original = fc.readConfigureGlobal();
  afterEach(() => {
    fc.configureGlobal(original);
  });

  it("applies FC_SEED as the global seed and leaves other settings alone", () => {
    fc.configureGlobal({ ...original, numRuns: 7 });
    expect(applyFcSeed("42")).toBe(42);
    expect(fc.readConfigureGlobal()).toMatchObject({ seed: 42, numRuns: 7 });
  });

  it("changes nothing when FC_SEED is unset", () => {
    expect(applyFcSeed(undefined)).toBeUndefined();
    expect(fc.readConfigureGlobal().seed).toBe(original.seed);
  });

  it("a failing property reports its seed and path, so the run can be replayed", () => {
    const failing = () => {
      fc.assert(
        fc.property(fc.nat(), (n) => n < 10),
        { seed: 123 },
      );
    };
    expect(failing).toThrow(/\{ seed: 123, path: "[\d:]+", endOnFailure: true \}/);
  });
});
