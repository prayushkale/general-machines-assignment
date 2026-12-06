import { describe, expect, it } from "vitest";
import { buildLine, captionOf, plotLine, promptLine, speechOf } from "./lines.ts";

describe("plotLine (S14 AC2: plot chosen — area, zone, road)", () => {
  const base = {
    areaM2: 6400,
    zone: {
      code: "พ.5",
      name: "Commercial (main commercial centre)",
      whatIf: false,
      outside: false,
    },
    roadFound: true,
    roadName: "Ratchadamri Rd",
    roadWidthM: 30,
  };

  it("says the area, the zone and the road with its width", () => {
    const line = plotLine(base);
    expect(line.kind).toBe("plot");
    expect(captionOf(line)).toBe(
      "Plot chosen: 6,400 square metres, zone พ.5 commercial, on Ratchadamri Rd, 30 metres wide.",
    );
  });

  it("never speaks the Thai zone code (an English voice cannot read it)", () => {
    const speech = speechOf(plotLine(base));
    expect(speech).not.toMatch(/[฀-๿]/);
    expect(speech).toContain("a commercial zone");
    expect(speech).toContain("6,400 square metres");
  });

  it("says when the road is not found or its width is not set", () => {
    expect(
      captionOf(plotLine({ ...base, roadFound: false, roadName: null, roadWidthM: null })),
    ).toContain("no road found yet");
    expect(captionOf(plotLine({ ...base, roadWidthM: null }))).toContain(
      "on Ratchadamri Rd, width not set",
    );
  });

  it("says an unnamed road was found, rather than no road", () => {
    expect(captionOf(plotLine({ ...base, roadName: null, roadWidthM: 8 }))).toContain(
      "on an unnamed road, 8 metres wide.",
    );
  });

  it("shows a Thai-only road name but does not speak it", () => {
    const line = plotLine({ ...base, roadName: "ซอยร่วมฤดี" });
    expect(captionOf(line)).toContain("on ซอยร่วมฤดี, 30 metres wide.");
    expect(speechOf(line)).toContain("on the road, 30 metres wide.");
    expect(speechOf(line)).not.toMatch(/[\u0E00-\u0E7F]/);
  });

  it("marks a what-if zone", () => {
    expect(captionOf(plotLine({ ...base, zone: { ...base.zone, whatIf: true } }))).toContain(
      "zone พ.5 commercial as a what-if",
    );
  });
});

describe("promptLine (S14 AC2: input prompts)", () => {
  it("asks for the road edge", () => {
    const line = promptLine("road-edge");
    expect(line.kind).toBe("prompt");
    expect(captionOf(line)).toMatch(/^Pick the road edge/);
  });

  it("asks for the road width", () => {
    expect(captionOf(promptLine("road-width"))).toMatch(/^Set the road width/);
  });
});

describe("buildLine (S14 AC2: building ready)", () => {
  const ready = {
    buildingType: "Office over retail",
    typology: "Podium + tower",
    feasible: true,
    floorsAbove: 24,
    totalGfaM2: 38_400,
    gfaCapM2: 38_400,
    limitedBy: "the floor area ratio",
  };

  it("says the type, floors, total area, share of the allowed floor area and the limiting rule", () => {
    const line = buildLine(ready);
    expect(line.kind).toBe("build");
    expect(captionOf(line)).toBe(
      "Building ready: Office over retail, podium and tower. 24 floors, 38,400 square metres, 100% of the allowed floor area. The floor area ratio limits it most.",
    );
  });

  it("rounds the share down so 99.6% never reads as 100%", () => {
    expect(captionOf(buildLine({ ...ready, totalGfaM2: 38_250 }))).toContain(
      "99% of the allowed floor area",
    );
  });

  it("counts a design within 1 m² of its cap as 100%", () => {
    expect(captionOf(buildLine({ ...ready, totalGfaM2: 38_399.6 }))).toContain(
      "38,400 square metres, 100% of the allowed floor area",
    );
  });

  it("says one floor, not one floors", () => {
    expect(captionOf(buildLine({ ...ready, floorsAbove: 1 }))).toContain("1 floor,");
  });

  it("says why a design that does not work fails", () => {
    expect(
      captionOf(buildLine({ ...ready, feasible: false, failReason: "No room for parking." })),
    ).toBe(
      "Building ready: Office over retail, podium and tower. It does not work: No room for parking.",
    );
  });
});
