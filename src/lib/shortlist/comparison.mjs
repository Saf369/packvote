export const COMPARISON_DIMENSIONS = Object.freeze([
  "budget",
  "activities",
  "feasibility",
  "accommodation",
  "compatibility",
  "advantages",
  "disadvantages",
]);

function scoreDetail(scoreBreakdown, key) {
  const parsed =
    typeof scoreBreakdown === "string" ? safeParse(scoreBreakdown) : scoreBreakdown;
  const component = parsed?.components?.[key];
  return typeof component?.detail === "string" && component.detail.trim()
    ? component.detail
    : "No scoring detail available.";
}

function safeParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function list(value) {
  return Array.isArray(value) ? value : [];
}

/** Organizer-facing side-by-side projection with every required dimension. */
export function buildComparisonRows(destinations) {
  return list(destinations).map((destination) => ({
    id: destination.id,
    name: destination.name,
    region: destination.region ?? "",
    country: destination.country ?? "",
    description: destination.description ?? "",
    status: destination.status,
    isManual: Boolean(destination.manual ?? destination.isManual),
    publishedAt: destination.publishedAt ?? null,
    estimatedCostPerPerson: Number(destination.estimatedCostPerPerson ?? 0),
    compatibilityScore: Number(destination.compatibilityScore ?? 0),
    activities: list(destination.activities),
    accommodationOptions: list(destination.accommodationOptions),
    advantages: list(destination.advantages ?? destination.pros),
    disadvantages: list(destination.disadvantages ?? destination.cons),
    feasibilityDetail: scoreDetail(destination.scoreBreakdown, "feasibility"),
    budgetDetail: scoreDetail(destination.scoreBreakdown, "budget"),
    suitabilityExplanation: destination.suitabilityExplanation ?? "",
  }));
}

/** Participant-facing DTO: only published fields, never survey or audit data. */
export function toParticipantDestination(destination) {
  return {
    id: destination.id,
    name: destination.name,
    region: destination.region ?? "",
    country: destination.country ?? "",
    description: destination.description ?? "",
    estimatedCostPerPerson: Number(destination.estimatedCostPerPerson ?? 0),
    compatibilityScore: Number(destination.compatibilityScore ?? 0),
    activities: list(destination.activities),
    accommodationOptions: list(destination.accommodationOptions),
    advantages: list(destination.pros),
    disadvantages: list(destination.cons),
    suitabilityExplanation: destination.suitabilityExplanation ?? "",
    publishedAt: destination.publishedAt,
  };
}
