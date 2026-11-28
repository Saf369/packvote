import { z } from "zod";

import {
  ACCOMMODATION_OPTIONS,
  INTEREST_OPTIONS,
} from "../preferences/validation.mjs";
import { TRAVEL_COMPLEXITY } from "../ai/constants.mjs";

function parseLines(value) {
  if (typeof value !== "string") return [];
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseCsvNumbers(value) {
  if (typeof value !== "string") return [];
  return value
    .split(/[\s,]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => Number(part));
}

function firstValue(formData, key) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

const shortText = (max) => z.string().trim().min(1).max(max);
const textList = (maxItems, maxLength = 240) =>
  z.array(shortText(maxLength)).min(1).max(maxItems);
const optionalTextList = (maxItems, maxLength = 240) =>
  z.array(shortText(maxLength)).max(maxItems);
const estimate = z.coerce.number().finite().nonnegative();

export const manualDestinationSchema = z
  .object({
    name: shortText(160),
    region: z.string().trim().max(120).default(""),
    country: shortText(120),
    description: shortText(1200),
    estimatedCostPerPerson: estimate,
    activities: textList(8),
    accommodationTypes: z.array(z.enum(ACCOMMODATION_OPTIONS)).min(1).max(4),
    estimatedNightlyCost: estimate,
    advantages: textList(6),
    disadvantages: textList(6),
    bestMonths: z
      .array(z.number().int().min(1).max(12))
      .min(1)
      .max(12)
      .refine((months) => new Set(months).size === months.length, {
        message: "Choose each month only once.",
      }),
    interestTags: z.array(z.enum(INTEREST_OPTIONS)).min(1).max(5),
    travelComplexity: z.enum(TRAVEL_COMPLEXITY),
    suitabilityExplanation: shortText(1200),
    potentialConflicts: optionalTextList(6),
  })
  .strict();

/** Parses an organizer form into validated fields without calling Gemini. */
export function parseManualDestinationForm(formData) {
  const raw = {
    name: firstValue(formData, "name"),
    region: firstValue(formData, "region"),
    country: firstValue(formData, "country"),
    description: firstValue(formData, "description"),
    estimatedCostPerPerson: firstValue(formData, "estimatedCostPerPerson"),
    activities: parseLines(formData.get("activities")),
    accommodationTypes: formData.getAll("accommodationTypes").map(String),
    estimatedNightlyCost: firstValue(formData, "estimatedNightlyCost"),
    advantages: parseLines(formData.get("advantages")),
    disadvantages: parseLines(formData.get("disadvantages")),
    bestMonths: parseCsvNumbers(formData.get("bestMonths")),
    interestTags: formData.getAll("interestTags").map(String),
    travelComplexity: firstValue(formData, "travelComplexity"),
    suitabilityExplanation: firstValue(formData, "suitabilityExplanation"),
    potentialConflicts: parseLines(formData.get("potentialConflicts")),
  };

  const parsed = manualDestinationSchema.safeParse(raw);
  if (parsed.success) {
    return { success: true, data: parsed.data, errors: {} };
  }

  /** @type {Record<string, string>} */
  const errors = {};
  for (const issue of parsed.error.issues) {
    const key = String(issue.path?.[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return { success: false, data: null, errors };
}

/** Shapes validated manual input for the deterministic compatibility scorer. */
export function toManualCandidate(data) {
  return {
    name: data.name,
    region: data.region,
    country: data.country,
    description: data.description,
    estimatedCostPerPerson: data.estimatedCostPerPerson,
    activities: data.activities,
    accommodationOptions: data.accommodationTypes.map((type) => ({
      type,
      estimatedNightlyCost: data.estimatedNightlyCost,
    })),
    advantages: data.advantages,
    disadvantages: data.disadvantages,
    bestMonths: data.bestMonths,
    interestTags: data.interestTags,
    travelComplexity: data.travelComplexity,
    suitabilityExplanation: data.suitabilityExplanation,
    potentialConflicts: data.potentialConflicts,
  };
}
