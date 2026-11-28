/// <reference types="@cloudflare/workers-types" />

// Wrangler generates the binding types in cloudflare-env.d.ts. These optional
// secrets are supplied at deploy time and intentionally have no config value.
declare global {
  interface CloudflareEnv {
    AUTH_EMAIL_WEBHOOK_URL?: string;
    AUTH_EMAIL_WEBHOOK_TOKEN?: string;
    GEMINI_API_KEY?: string;
    AI_PROMPT_VERSION?: string;
    AI_PROMPT_VARIANT?: string;
  }
}

export {};
