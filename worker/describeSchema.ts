// The settings "Describe it in words" (PK-71) can fill, shared by the Worker (to check Claude's
// reply) and the browser (to check the Worker's). Only settings: never the plot's shape.
import * as v from "valibot";

/** The building types, as the Plot card names them (src/domain/scenario/scenario.ts). */
export const DESCRIBE_TYPES = [
  "office-retail",
  "condo",
  "hotel-retail",
  "retail-leisure",
  "mixed",
] as const;

export const MAX_DESCRIBE_CHARS = 300;
/** The road width range the Plot card accepts (src/state/store.ts ROAD_MIN_M / ROAD_MAX_M). */
export const ROAD_MIN = 1;
export const ROAD_MAX = 200;

/** null: the text did not say. Enum values are compared without case (structured outputs may
 * change the capitalisation). */
export const DescribedSettings = v.strictObject({
  buildingType: v.nullable(v.pipe(v.string(), v.toLowerCase(), v.picklist(DESCRIBE_TYPES))),
  roadWidthM: v.nullable(
    v.pipe(v.number(), v.integer(), v.minValue(ROAD_MIN), v.maxValue(ROAD_MAX)),
  ),
  nearStation: v.nullable(v.boolean()),
});

export type DescribedSettings = v.InferOutput<typeof DescribedSettings>;

/** The same shape as a JSON schema, for Claude's structured output. */
export const DESCRIBE_JSON_SCHEMA = {
  type: "object",
  properties: {
    buildingType: {
      anyOf: [{ type: "string", enum: [...DESCRIBE_TYPES] }, { type: "null" }],
      description:
        "office-retail: offices over shops. condo: flats / apartments / residential. " +
        "hotel-retail: a hotel. retail-leisure: a mall, shops, cinema. mixed: a mix including homes. " +
        "null when the text names no building type.",
    },
    roadWidthM: {
      anyOf: [{ type: "integer" }, { type: "null" }],
      description:
        "Width of the road / soi in front of the plot, in whole metres. null when not given.",
    },
    nearStation: {
      anyOf: [{ type: "boolean" }, { type: "null" }],
      description:
        "true when the text says a rail station (BTS, MRT, ARL, SRT) is near or within 500 m; " +
        "false when it says there is none nearby; null when it does not say.",
    },
  },
  required: ["buildingType", "roadWidthM", "nearStation"],
  additionalProperties: false,
} as const;
