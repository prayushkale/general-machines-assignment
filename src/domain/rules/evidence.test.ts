// PK-46 (US5): every citation a rule drawer shows has a gazette crop with the sentence boxed,
// or a reason it has none that is also logged in docs/ASSUMPTIONS.md. Node-only: reads files.
import { existsSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CITES } from "./data/citations.ts";
import { EVIDENCE, evidenceFor, ruleCitationKeys } from "./evidence.ts";

const RULE_CITATION_KEYS = ruleCitationKeys();

const MAX_BYTES = 80 * 1024;

/** Width and height from a WebP file header (VP8, VP8L or VP8X). */
function webpSize(buf: Buffer): { width: number; height: number } {
  expect(buf.toString("ascii", 0, 4)).toBe("RIFF");
  expect(buf.toString("ascii", 8, 12)).toBe("WEBP");
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8 ") {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === "VP8L") {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8X") {
    return { width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
  }
  throw new Error(`unknown WebP chunk ${chunk}`);
}

describe("ruleCitationKeys (derived from pa5.ts and ya10.ts)", () => {
  it("lists the 37 citations the rules and loaded zones (พ.5, ย.10) use, without repeats", () => {
    expect(RULE_CITATION_KEYS).toHaveLength(37);
    expect(new Set(RULE_CITATION_KEYS).size).toBe(37);
    expect(RULE_CITATION_KEYS).toContain("pa5Far");
    expect(RULE_CITATION_KEYS).toContain("pa5Hotel");
    expect(RULE_CITATION_KEYS).toContain("ya10Far");
    expect(RULE_CITATION_KEYS).toContain("ya10Osr");
    expect(RULE_CITATION_KEYS).toContain("ya10Retail5k");
  });

  it("leaves out the clauses only the Sources drawer cites", () => {
    expect(RULE_CITATION_KEYS).not.toContain("bmaParkingHotel");
    expect(RULE_CITATION_KEYS).not.toContain("bcaS8Fire");
  });
});

describe("EVIDENCE table", () => {
  const assumptions = readFileSync("docs/ASSUMPTIONS.md", "utf8");

  it.each(RULE_CITATION_KEYS)("%s has a crop or a logged reason", (key) => {
    const entry = EVIDENCE[key];
    expect(entry, `${key} has no evidence entry`).toBeDefined();
    if (entry && "missing" in entry) {
      expect(entry.missing.trim()).not.toBe("");
      expect(assumptions, `${key}: log the missing crop as a limitation`).toContain(
        `evidence crop ${key}`,
      );
    }
  });

  it("has no entries for citations no rule uses", () => {
    for (const key of Object.keys(EVIDENCE)) {
      expect(RULE_CITATION_KEYS).toContain(key);
    }
  });

  const crops = Object.entries(EVIDENCE).flatMap(([key, e]) => ("src" in e ? [{ key, ...e }] : []));

  it.each(crops)("$key: the crop file exists, is under 80 KB and matches its size", (crop) => {
    expect(crop.src).toBe(`/evidence/${crop.key}.webp`);
    const path = `public${crop.src}`;
    expect(existsSync(path), path).toBe(true);
    expect(statSync(path).size).toBeLessThan(MAX_BYTES);
    expect(webpSize(readFileSync(path))).toEqual({ width: crop.width, height: crop.height });
  });
});

describe("evidenceFor", () => {
  it("finds the FAR crop (ข้อ 22 para 3(1)) and ย.10 FAR/OSR crops (ข้อ 17 para 3), placed from the text layer", () => {
    const crop = evidenceFor(CITES.pa5Far);
    expect(crop?.src).toBe("/evidence/pa5Far.webp");
    expect(crop?.manual).toBe(false);
    expect(evidenceFor(CITES.ya10Far)?.src).toBe("/evidence/ya10Far.webp");
    expect(evidenceFor(CITES.ya10Osr)?.src).toBe("/evidence/ya10Osr.webp");
  });

  it("finds a crop for a copy of a citation (lookup by content, not identity)", () => {
    expect(evidenceFor({ ...CITES.pa5Far })?.src).toBe("/evidence/pa5Far.webp");
  });

  it("returns undefined for a citation no rule uses", () => {
    expect(evidenceFor(CITES.bmaParkingHotel)).toBeUndefined();
  });
});
