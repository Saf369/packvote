import { z } from "zod";

import {
  ACCOMMODATION_OPTIONS,
  INTEREST_OPTIONS,
} from "../preferences/validation.mjs";
import { RECOMMENDATION_COUNT, TRAVEL_COMPLEXITY } from "./constants.mjs";

const shortText = (max) => z.string().trim().min(1).max(max);
const textList = (maxItems, maxLength = 240) =>
  z.array(shortText(maxLength)).min(1).max(maxItems);
const usdEstimate = z.number().finite().nonnegative();

export const accommodationOptionSchema = z
  .object({
    type: z.enum(ACCOMMODATION_OPTIONS),
    estimatedNightlyCost: usdEstimate,
  })
  .strict();

export const recommendationCandidateSchema = z
  .object({
    name: shortText(160),
    region: shortText(120),
    country: shortText(120),
    description: shortText(1200),
    estimatedCostPerPerson: usdEstimate,
    activities: textList(8),
    accommodationOptions: z.array(accommodationOptionSchema).min(1).max(4),
    advantages: textList(6),
    disadvantages: textList(6),
    bestMonths: z
      .array(z.number().int().min(1).max(12))
      .min(1)
      .max(12)
      .refine((months) => new Set(months).size === months.length, {
        message: "bestMonths must not contain duplicates",
      }),
    interestTags: z.array(z.enum(INTEREST_OPTIONS)).min(1).max(5),
    travelComplexity: z.enum(TRAVEL_COMPLEXITY),
    suitabilityExplanation: shortText(1200),
    potentialConflicts: z.array(shortText(240)).max(6),
  })
  .strict();

export const recommendationResponseSchema = z
  .object({
    destinations: z
      .array(recommendationCandidateSchema)
      .length(RECOMMENDATION_COUNT),
  })
  .strict();

/** Gemini accepts a subset of JSON Schema; remove Zod's dialect marker. */
export function recommendationJsonSchema() {
  const schema = z.toJSONSchema(recommendationResponseSchema, {
    target: "draft-2020-12",
  });
  if (schema && typeof schema === "object" && !Array.isArray(schema)) {
    delete schema.$schema;
  }
  return schema;
}

export function formatSchemaIssues(error) {
  if (!error || !Array.isArray(error.issues)) return "unknown schema error";
  return error.issues
    .map((issue) => `${issue.path?.join(".") || "root"}: ${issue.message}`)
    .slice(0, 8)
    .join("; ");
}
