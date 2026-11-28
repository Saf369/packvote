import {
  DEFAULT_PROMPT_VARIANT,
  DEFAULT_SCORE_WEIGHTS,
  RECOMMENDATION_PROMPT_NAME,
  SCORE_WEIGHT_KEYS,
} from "./constants.mjs";
import { validateWeights } from "./scoring.mjs";

function readNumber(env, key, fallback, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const raw = env?.[key];
  if (raw === undefined || raw === null || raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${key} must be a number between ${min} and ${max}.`);
  }
  return value;
}

export function readAiConfig(env = process.env) {
  const weights = {};
  for (const key of SCORE_WEIGHT_KEYS) {
    const envName = `AI_WEIGHT_${key.toUpperCase()}`;
    weights[key] = readNumber(env, envName, DEFAULT_SCORE_WEIGHTS[key], {
      min: 0,
      max: 1,
    });
  }
  const validatedWeights = validateWeights(weights);

  return {
    apiKey: typeof env?.GEMINI_API_KEY === "string" ? env.GEMINI_API_KEY.trim() : "",
    model:
      typeof env?.AI_MODEL === "string" && env.AI_MODEL.trim()
        ? env.AI_MODEL.trim()
        : "gemini-2.5-flash",
    promptName:
      typeof env?.AI_PROMPT_NAME === "string" && env.AI_PROMPT_NAME.trim()
        ? env.AI_PROMPT_NAME.trim()
        : RECOMMENDATION_PROMPT_NAME,
    promptVersion: readNumber(env, "AI_PROMPT_VERSION", 0, { min: 0, max: 1_000_000 }),
    promptVariant:
      typeof env?.AI_PROMPT_VARIANT === "string" && env.AI_PROMPT_VARIANT.trim()
        ? env.AI_PROMPT_VARIANT.trim()
        : "",
    maxAttempts: Math.max(
      1,
      Math.min(3, Math.round(readNumber(env, "AI_MAX_ATTEMPTS", 2, { min: 1, max: 3 }))),
    ),
    temperature: readNumber(env, "AI_TEMPERATURE", 0.2, { min: 0, max: 2 }),
    maxOutputTokens: Math.round(
      readNumber(env, "AI_MAX_OUTPUT_TOKENS", 8192, { min: 512, max: 32768 }),
    ),
    timeoutMs: Math.round(
      readNumber(env, "AI_REQUEST_TIMEOUT_MS", 20000, { min: 1000, max: 120000 }),
    ),
    costPerMillionInputTokens: readNumber(
      env,
      "AI_COST_PER_MILLION_INPUT_TOKENS",
      0,
      { min: 0 },
    ),
    costPerMillionOutputTokens: readNumber(
      env,
      "AI_COST_PER_MILLION_OUTPUT_TOKENS",
      0,
      { min: 0 },
    ),
    defaultPromptVariant:
      typeof env?.AI_DEFAULT_PROMPT_VARIANT === "string" &&
      env.AI_DEFAULT_PROMPT_VARIANT.trim()
        ? env.AI_DEFAULT_PROMPT_VARIANT.trim()
        : DEFAULT_PROMPT_VARIANT,
    weights: validatedWeights,
  };
}

export function estimateRequestCost(config, usage) {
  const input = Number(usage?.inputTokens) || 0;
  const output = Number(usage?.outputTokens) || 0;
  const total =
    (input / 1_000_000) * Number(config.costPerMillionInputTokens || 0) +
    (output / 1_000_000) * Number(config.costPerMillionOutputTokens || 0);
  return Math.round(total * 1_000_000) / 1_000_000;
}
