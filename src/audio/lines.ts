// Narration lines (spec 002 § S14): fixed English templates, no AI (AC4). Each line is a list of
// phrases; a phrase has the caption text and the text spoken for it, which differ only where an
// English voice cannot read the caption (the Thai zone code) or would read it badly ("Rd").

export type LineKind = "plot" | "prompt" | "build";

export interface Phrase {
  caption: string;
  speech: string;
}

export interface Line {
  kind: LineKind;
  phrases: readonly Phrase[];
}

export const captionOf = (line: Line): string => line.phrases.map((p) => p.caption).join(" ");
export const speechOf = (line: Line): string => line.phrases.map((p) => p.speech).join(" ");

const n = (value: number) => Math.round(value).toLocaleString("en-US");

/** Spoken like the caption, with road abbreviations spelled out. */
const say = (caption: string): Phrase => ({
  caption,
  speech: caption.replace(/\bRd\b/g, "Road").replace(/\bSt\b/g, "Street"),
});

export interface PlotFacts {
  areaM2: number;
  zone: { code: string; name: string; whatIf: boolean; outside: boolean };
  /** A road was found (it may have no name in the map data). */
  roadFound: boolean;
  roadName: string | null;
  roadWidthM: number | null;
}

/** "Plot chosen": area, zone and road (AC2). */
export function plotLine({ areaM2, zone, roadFound, roadName, roadWidthM }: PlotFacts): Line {
  // "Commercial (main commercial centre)" → "commercial".
  const kind = (zone.name.split(/[\s(]/)[0] ?? "").toLowerCase();
  const whatIf = zone.whatIf ? " as a what-if" : "";
  const outside = zone.outside ? "outside the zone map, " : "";
  const width = roadWidthM === null ? "width not set." : `${n(roadWidthM)} metres wide.`;
  // A Thai-only name is shown but not spoken: an English voice cannot read it.
  const thaiOnly = roadName !== null && !/[A-Za-z]/.test(roadName);
  const road: Phrase = !roadFound
    ? say("no road found yet.")
    : roadName === null
      ? say(`on an unnamed road, ${width}`)
      : thaiOnly
        ? { caption: `on ${roadName}, ${width}`, speech: `on the road, ${width}` }
        : say(`on ${roadName}, ${width}`);
  return {
    kind: "plot",
    phrases: [
      say(`Plot chosen: ${n(areaM2)} square metres,`),
      {
        caption: `${outside}zone ${zone.code} ${kind}${whatIf},`,
        speech: `${outside}a ${kind} zone${whatIf},`,
      },
      road,
    ],
  };
}

export type PromptId = "road-edge" | "road-width";

const PROMPTS: Record<PromptId, readonly string[]> = {
  "road-edge": ["Pick the road edge:", "click the side of the plot that faces the road."],
  "road-width": ["Set the road width", "in whole metres."],
};

/** An input prompt (AC2). */
export function promptLine(id: PromptId): Line {
  return { kind: "prompt", phrases: PROMPTS[id].map(say) };
}

export interface BuildFacts {
  /** "Office over retail". */
  buildingType: string;
  /** The design card name, "Podium + tower". */
  typology: string;
  feasible: boolean;
  failReason?: string;
  floorsAbove: number;
  totalGfaM2: number;
  gfaCapM2: number;
  /** "the floor area ratio", "the height limit". */
  limitedBy: string;
}

/** "Building ready": type, floors, total floor area, share of the allowed floor area used and the
 * rule that limits it most (AC2). */
export function buildLine(f: BuildFacts): Line {
  const typology = f.typology.replace(" + ", " and ").toLowerCase();
  const head = say(`Building ready: ${f.buildingType}, ${typology}.`);
  if (!f.feasible) {
    return {
      kind: "build",
      phrases: [head, say(`It does not work: ${f.failReason ?? ""}`.trim())],
    };
  }
  // Within 1 m² of the cap is at the cap (as the design note counts it); otherwise rounded down,
  // so a design just under its cap never reads as using all of it.
  const share =
    f.totalGfaM2 >= f.gfaCapM2 - 1
      ? 100
      : f.gfaCapM2 > 0
        ? Math.floor((f.totalGfaM2 / f.gfaCapM2) * 100)
        : 0;
  const floors = `${n(f.floorsAbove)} ${f.floorsAbove === 1 ? "floor" : "floors"}`;
  const limit = f.limitedBy.charAt(0).toUpperCase() + f.limitedBy.slice(1);
  return {
    kind: "build",
    phrases: [
      head,
      say(`${floors}, ${n(f.totalGfaM2)} square metres,`),
      say(`${String(share)}% of the allowed floor area.`),
      say(`${limit} limits it most.`),
    ],
  };
}
