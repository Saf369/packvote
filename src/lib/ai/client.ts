import "server-only";

import { GoogleGenAI } from "@google/genai";

type GenerateContentParams = Parameters<
  GoogleGenAI["models"]["generateContent"]
>[0];
type GenerateContentResponse = Awaited<
  ReturnType<GoogleGenAI["models"]["generateContent"]>
>;

export type GeminiModelClient = {
  generateContent(params: GenerateContentParams): Promise<GenerateContentResponse>;
};

/**
 * The API key is read only inside this server module. It is never returned to
 * the client or written to D1. SDK-level retries are disabled so the shared
 * generation loop owns the bounded retry policy.
 */
export function createGeminiModelClient({
  apiKey,
  timeoutMs,
}: {
  apiKey: string;
  timeoutMs: number;
}): GeminiModelClient {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: timeoutMs,
      retryOptions: { attempts: 1 },
    },
  });
  return {
    generateContent: (params) => client.models.generateContent(params),
  };
}
