import { describe, expect, it } from "vitest";
import { fmtFloors, fmtHeight } from "./format.ts";

describe("fmtHeight", () => {
  it("never rounds a low-rise height up to the 23 m line (AC5)", () => {
    expect(fmtHeight(22.5)).toBe("22.5 m");
    expect(fmtHeight(22.96)).toBe("22.9 m");
  });
  it("drops the decimal for whole metres", () => {
    expect(fmtHeight(40)).toBe("40 m");
    expect(fmtHeight(123)).toBe("123 m");
  });
});

describe("fmtFloors", () => {
  it("says floor for one and floors otherwise (Stage 8 defect: '1 floors' at an 8 m road)", () => {
    expect(fmtFloors(1)).toBe("1 floor");
    expect(fmtFloors(0)).toBe("0 floors");
    expect(fmtFloors(24)).toBe("24 floors");
  });
});
