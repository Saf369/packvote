import { ACCOMMODATION_OPTIONS, INTEREST_OPTIONS } from "../preferences/validation.mjs";
import { RECOMMENDATION_COUNT } from "./constants.mjs";

export const DEFAULT_PROMPT_TEMPLATE = `You are helping a group choose a shared trip destination.

Use ONLY the aggregate group profile below. Do not infer or repeat individual identities, names, or private free-text answers.

AGGREGATE GROUP PROFILE:
{{AGGREGATE_PROFILE}}

Return exactly {{RECOMMENDATION_COUNT}} distinct destinations. For each destination:
- name, region, and country
- a concise description (2-3 sentences)
- estimatedCostPerPerson: a rough per-person estimate in USD. This is an estimate, not a live price.
- activities: 2-6 concrete suggested activities
- accommodationOptions: 1-4 options. Each type MUST be one of: {{ACCOMMODATION_OPTIONS}}. Include a rough nightly estimate in USD.
- advantages and disadvantages: 1-5 short items each
- bestMonths: 1-12 month numbers when the destination is most suitable
- interestTags: 1-5 labels from: {{INTEREST_OPTIONS}}
- travelComplexity: "low", "medium", or "high" from the group's starting location
- suitabilityExplanation: why this destination fits the aggregate profile
- potentialConflicts: 0-5 honest conflicts with the group's stated preferences

Rules:
- Never claim live prices, availability, or real-time conditions. All cost figures are estimates only.
- Do not assign a compatibility score. The application computes scores deterministically from your factual fields.
- Avoid repeating the same country unless the group profile strongly supports it.
- Output valid JSON that matches the supplied schema exactly, with no markdown or commentary.`;

export function renderPrompt(
  template,
  { aggregation, count = RECOMMENDATION_COUNT },
) {
  if (typeof template !== "string" || template.trim() === "") {
    throw new Error("Prompt template is empty.");
  }
  return template
    .replaceAll("{{AGGREGATE_PROFILE}}", JSON.stringify(aggregation ?? {}, null, 2))
    .replaceAll("{{RECOMMENDATION_COUNT}}", String(count))
    .replaceAll("{{ACCOMMODATION_OPTIONS}}", ACCOMMODATION_OPTIONS.join(", "))
    .replaceAll("{{INTEREST_OPTIONS}}", INTEREST_OPTIONS.join(", "));
}

export function hasUnresolvedPromptPlaceholders(prompt) {
  return /\{\{[A-Z_]+\}\}/.test(prompt);
}
