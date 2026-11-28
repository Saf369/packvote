import {
  formatSchemaIssues,
  recommendationJsonSchema,
  recommendationResponseSchema,
} from "./response.mjs";
import { RETRYABLE_STATUS_CODES } from "./constants.mjs";

export class AiError extends Error {
  constructor(message, options = {}) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = "AiError";
    this.retryable = Boolean(options.retryable);
    this.status = options.status ?? null;
  }
}

export class AiConfigurationError extends AiError {
  constructor(message, options) {
    super(message, options);
    this.name = "AiConfigurationError";
  }
}

export class AiResponseError extends AiError {
  constructor(message, options) {
    super(message, options);
    this.name = "AiResponseError";
  }
}

export class AiQuotaError extends AiError {
  constructor(message, options) {
    super(message, { ...options, retryable: true });
    this.name = "AiQuotaError";
  }
}

export class AiTransientError extends AiError {
  constructor(message, options) {
    super(message, { ...options, retryable: true });
    this.name = "AiTransientError";
  }
}

function extractText(response) {
  if (typeof response?.text === "string") return response.text;
  const parts = response?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    return parts
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("");
  }
  return "";
}

function extractUsage(response) {
  const metadata = response?.usageMetadata ?? {};
  const inputTokens = Math.max(0, Number(metadata.promptTokenCount) || 0);
  const outputTokens = Math.max(
    0,
    Number(metadata.candidatesTokenCount ?? metadata.responseTokenCount) || 0,
  );
  const totalTokens = Math.max(
    0,
    Number(metadata.totalTokenCount) || inputTokens + outputTokens,
  );
  return { inputTokens, outputTokens, totalTokens };
}

export function classifyAiError(error) {
  if (error instanceof AiError) return error;
  const status = Number(error?.status ?? error?.cause?.status) || null;
  const message = String(error?.message ?? error ?? "");
  const normalized = message.toLowerCase();
  if (status === 429 || normalized.includes("quota") || normalized.includes("rate limit")) {
    return new AiQuotaError(message || "Gemini quota or rate limit reached.", {
      cause: error,
      status: status ?? 429,
    });
  }
  if (RETRYABLE_STATUS_CODES.includes(status)) {
    return new AiTransientError(message || "Gemini is temporarily unavailable.", {
      cause: error,
      status,
    });
  }
  if (
    normalized.includes("fetch failed") ||
    normalized.includes("network") ||
    normalized.includes("timeout") ||
    normalized.includes("temporarily unavailable")
  ) {
    return new AiTransientError(message || "Gemini request failed temporarily.", {
      cause: error,
    });
  }
  return new AiError(message || "Gemini request failed.", {
    cause: error,
    status,
  });
}

export function retryDelayMs(attempt, baseDelayMs = 250, maxDelayMs = 2000) {
  return Math.min(maxDelayMs, baseDelayMs * 2 ** Math.max(0, attempt - 1));
}

function parseAndValidate(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new AiResponseError("Gemini returned text that was not valid JSON.", {
      retryable: false,
    });
  }
  const parsed = recommendationResponseSchema.safeParse(value);
  if (!parsed.success) {
    throw new AiResponseError(
      `Gemini returned an invalid recommendation payload: ${formatSchemaIssues(parsed.error)}`,
      { retryable: false },
    );
  }
  return parsed.data;
}

/**
 * Dependency-injected Gemini call loop. Tests pass a mock `modelClient`;
 * production passes an adapter around @google/genai's `models.generateContent`.
 */
export async function runGeneration({
  modelClient,
  prompt,
  config = {},
  maxAttempts = 2,
  sleep = async () => {},
  now = () => Date.now(),
  schema = recommendationJsonSchema(),
}) {
  if (!modelClient || typeof modelClient.generateContent !== "function") {
    throw new AiConfigurationError("A Gemini model client is required.");
  }
  if (typeof prompt !== "string" || prompt.trim() === "") {
    throw new AiConfigurationError("A rendered prompt is required.");
  }
  const attemptsAllowed = Math.max(1, Math.min(5, Math.round(maxAttempts)));
  const startedAt = now();
  let lastError;

  for (let attempt = 1; attempt <= attemptsAllowed; attempt += 1) {
    try {
      const response = await modelClient.generateContent({
        model: config.model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseJsonSchema: schema,
          temperature: config.temperature,
          maxOutputTokens: config.maxOutputTokens,
        },
      });
      const text = extractText(response);
      if (!text.trim()) {
        throw new AiResponseError("Gemini returned an empty response.", { retryable: false });
      }
      const data = parseAndValidate(text);
      return {
        data,
        usage: extractUsage(response),
        attempts: attempt,
        latencyMs: Math.max(0, now() - startedAt),
      };
    } catch (error) {
      lastError = classifyAiError(error);
      lastError.attempts = attempt;
      lastError.latencyMs = Math.max(0, now() - startedAt);
      if (!lastError.retryable || attempt === attemptsAllowed) break;
      await sleep(retryDelayMs(attempt));
    }
  }

  throw lastError ?? new AiError("Gemini generation failed.");
}
