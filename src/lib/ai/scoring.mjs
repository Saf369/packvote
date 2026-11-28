import {
  DEFAULT_SCORE_WEIGHTS,
  SCORE_WEIGHT_KEYS,
} from "./constants.mjs";

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function round(value) {
  return Math.round(value * 10) / 10;
}

export function validateWeights(weights) {
  if (!weights || typeof weights !== "object") {
    throw new Error("Score weights must be an object.");
  }
  const values = SCORE_WEIGHT_KEYS.map((key) => Number(weights[key]));
  if (values.some((value) => !Number.isFinite(value) || value < 0)) {
    throw new Error("Score weights must be non-negative numbers.");
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  if (Math.abs(total - 1) > 0.0001) {
    throw new Error("Score weights must add up to 1.");
  }
  return Object.fromEntries(SCORE_WEIGHT_KEYS.map((key, index) => [key, values[index]]));
}

function overlap(entries, tags) {
  const counts = new Map(
    (Array.isArray(entries) ? entries : []).map((entry) => [entry.value, entry.count]),
  );
  const matched = (Array.isArray(tags) ? tags : []).filter((tag) => counts.has(tag));
  const denominator = Math.min(3, Math.max(1, counts.size));
  const score = matched.length === 0 ? 0 : Math.round((matched.length / denominator) * 100);
  return { score: clamp(score), matched };
}

function budgetScore(aggregation, destination) {
  const cost = Number(destination.estimatedCostPerPerson);
  const budget = aggregation.budget ?? {};
  const floor = Number(budget.floor) || 0;
  const target = Number(budget.target) || floor;
  const ceiling = Number(budget.ceiling) || target;

  if (!Number.isFinite(cost) || cost <= 0) {
    return { score: 0, detail: "No usable cost estimate was provided." };
  }
  if (cost <= floor) {
    return {
      score: 100,
      detail: `Estimate ${cost} is at or below the group floor of ${floor}.`,
    };
  }
  if (cost <= target) {
    const score = 100 - 20 * ((cost - floor) / Math.max(1, target - floor));
    return {
      score: round(score),
      detail: `Estimate ${cost} is between the floor ${floor} and target ${target}.`,
    };
  }
  if (cost <= ceiling) {
    const score = 80 - 20 * ((cost - target) / Math.max(1, ceiling - target));
    return {
      score: round(score),
      detail: `Estimate ${cost} is above the target ${target} but within the ceiling ${ceiling}.`,
    };
  }
  const score = 60 - 60 * ((cost - ceiling) / Math.max(1, ceiling));
  return {
    score: round(clamp(score)),
    detail: `Estimate ${cost} exceeds the group ceiling of ${ceiling}.`,
  };
}

function dateScore(aggregation, destination) {
  const months = Array.isArray(aggregation.dates?.months) ? aggregation.dates.months : [];
  const conflicts = Number(aggregation.dates?.conflictCount) || 0;
  if (months.length === 0) {
    return {
      score: 70,
      detail: "No shared travel window was available, so date fit is neutral.",
    };
  }
  const bestMonths = new Set(Array.isArray(destination.bestMonths) ? destination.bestMonths : []);
  const direct = months.filter((month) => bestMonths.has(month)).length;
  const adjacent = months.some(
    (month) => bestMonths.has(month === 12 ? 1 : month + 1) || bestMonths.has(month === 1 ? 12 : month - 1),
  );
  let score;
  let detail;
  if (direct >= Math.min(2, months.length)) {
    score = 100;
    detail = `Best months overlap the shared travel window (${months.join(", ")}).`;
  } else if (direct > 0) {
    score = 75;
    detail = `Some best months overlap the shared travel window (${months.join(", ")}).`;
  } else if (adjacent) {
    score = 50;
    detail = "Best months are adjacent to, but outside, the shared travel window.";
  } else {
    score = 25;
    detail = `Best months do not overlap the shared travel window (${months.join(", ")}).`;
  }
  if (conflicts > 0) {
    detail += ` ${conflicts} date conflict${conflicts === 1 ? "" : "s"} were found in the group.`;
  }
  return { score, detail };
}

function interestScore(aggregation, destination) {
  const result = overlap(aggregation.interests, destination.interestTags);
  const matched = result.matched.length > 0 ? result.matched.join(", ") : "none";
  return {
    score: result.score,
    detail: `Matched group interests: ${matched}.`,
  };
}

function feasibilityScore(aggregation, destination) {
  const complexity = destination.travelComplexity;
  const base = { low: 100, medium: 75, high: 50 }[complexity] ?? 50;
  let score = base;
  const notes = [`Travel complexity is ${complexity}.`];
  const origin = String(aggregation.trip?.startingLocation ?? "").toLowerCase();
  const destinationText = [destination.name, destination.region, destination.country]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const localMatch =
    origin.length > 0 &&
    destinationText.length > 0 &&
    [destination.country, destination.region]
      .filter((part) => typeof part === "string" && part.trim().length > 1)
      .some((part) => origin.includes(part.toLowerCase()));

  if (localMatch) {
    score += 10;
    notes.push("Destination matches the group's starting region.");
  }
  const transport = Array.isArray(aggregation.transportation)
    ? aggregation.transportation.map((entry) => entry.value)
    : [];
  if (transport.includes("Direct flights") && complexity === "high") {
    score -= 10;
    notes.push("High complexity conflicts with the preference for direct flights.");
  }
  if (
    complexity === "low" &&
    transport.some((value) => ["Train", "Public transit", "Walking and cycling"].includes(value))
  ) {
    score += 5;
    notes.push("Low complexity supports the group's preferred transport style.");
  }
  return { score: round(clamp(score)), detail: notes.join(" ") };
}

function accommodationScore(aggregation, destination) {
  const options = Array.isArray(destination.accommodationOptions)
    ? destination.accommodationOptions
    : [];
  const result = overlap(
    aggregation.accommodation,
    options.map((option) => option.type),
  );
  const matched = result.matched.length > 0 ? result.matched.join(", ") : "none";
  const score = result.score === 0 ? 35 : result.score;
  return {
    score,
    detail:
      result.score === 0
        ? `No accommodation option matched the group's preferences (${matched}).`
        : `Matched accommodation preferences: ${matched}.`,
  };
}

/**
 * Deterministic scoring. Gemini never supplies or influences the final score.
 * @param {unknown} aggregation
 * @param {unknown} destination
 * @param {Record<string, number>} [weights]
 */
export function calculateCompatibility(aggregation, destination, weights = DEFAULT_SCORE_WEIGHTS) {
  const resolvedWeights = validateWeights(weights);
  const components = {
    budget: { ...budgetScore(aggregation, destination), weight: resolvedWeights.budget },
    date: { ...dateScore(aggregation, destination), weight: resolvedWeights.date },
    interest: { ...interestScore(aggregation, destination), weight: resolvedWeights.interest },
    feasibility: {
      ...feasibilityScore(aggregation, destination),
      weight: resolvedWeights.feasibility,
    },
    accommodation: {
      ...accommodationScore(aggregation, destination),
      weight: resolvedWeights.accommodation,
    },
  };

  const score = round(
    Object.values(components).reduce(
      (total, component) => total + component.score * component.weight,
      0,
    ),
  );
  const explanation = Object.entries(components)
    .map(
      ([key, component]) =>
        `${key[0].toUpperCase()}${key.slice(1)} ${round(component.score)}/100 (${Math.round(
          component.weight * 100,
        )}%): ${component.detail}`,
    )
    .join(" ");

  return {
    score,
    components: Object.fromEntries(
      Object.entries(components).map(([key, component]) => [
        key,
        {
          score: round(component.score),
          weight: component.weight,
          detail: component.detail,
        },
      ]),
    ),
    explanation,
  };
}
