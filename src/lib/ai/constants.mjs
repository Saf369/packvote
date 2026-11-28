export const RECOMMENDATION_PROMPT_NAME = "destination_recommendations";

export const DEFAULT_PROMPT_VARIANT = "control";
export const DEFAULT_PROMPT_VERSION = 1;
export const RECOMMENDATION_COUNT = 5;

export const DEFAULT_SCORE_WEIGHTS = Object.freeze({
  budget: 0.3,
  date: 0.25,
  interest: 0.25,
  feasibility: 0.1,
  accommodation: 0.1,
});

export const SCORE_WEIGHT_KEYS = Object.freeze(Object.keys(DEFAULT_SCORE_WEIGHTS));

export const TRAVEL_COMPLEXITY = Object.freeze(["low", "medium", "high"]);

export const RETRYABLE_STATUS_CODES = Object.freeze([408, 429, 500, 502, 503, 504]);
