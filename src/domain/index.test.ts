import { describe, expect, it } from "vitest";
import * as domain from "./index.ts";

describe("domain public API (smoke)", () => {
  it("loads in a plain Node environment with no DOM", () => {
    expect(typeof globalThis.document).toBe("undefined");
    expect(domain.DOMAIN_API_VERSION).toBe(2);
  });
});
