import "server-only";

import { and, desc, eq } from "drizzle-orm";

import {
  DEFAULT_PROMPT_TEMPLATE,
  hasUnresolvedPromptPlaceholders,
  renderPrompt,
} from "./prompt.mjs";
import {
  DEFAULT_PROMPT_VARIANT,
  DEFAULT_PROMPT_VERSION,
} from "./constants.mjs";
import { stableBucket } from "./hash.mjs";
import type { AiConfig } from "./types";
import type { getDb } from "@/lib/db";
import { prompts } from "@/lib/db/schema";

type Db = Awaited<ReturnType<typeof getDb>>;

export type ResolvedPrompt = {
  id: string;
  name: string;
  version: number;
  variant: string;
  template: string;
  selection: "default" | "env_override" | "explicit_version";
  bucket: number;
};

async function seedDefaultPrompt(db: Db, promptName: string) {
  await db
    .insert(prompts)
    .values({
      id: crypto.randomUUID(),
      promptName,
      version: DEFAULT_PROMPT_VERSION,
      variant: DEFAULT_PROMPT_VARIANT,
      promptTemplate: DEFAULT_PROMPT_TEMPLATE,
      active: true,
    })
    .onConflictDoNothing();
}

function weightedVariantIndex<T extends { variant: string; trafficWeight: number }>(
  rows: T[],
  bucket: number,
) {
  const total = rows.reduce((sum, row) => sum + Math.max(0, row.trafficWeight), 0);
  if (total <= 0) return 0;
  const target = bucket % total;
  let cumulative = 0;
  for (let index = 0; index < rows.length; index += 1) {
    cumulative += Math.max(0, rows[index].trafficWeight);
    if (target < cumulative) return index;
  }
  return rows.length - 1;
}

/**
 * Prompts are versioned in D1. A/B variants share a version and are selected
 * by a stable trip-id bucket unless an operator forces one through env vars.
 */
export async function resolvePrompt(
  db: Db,
  config: AiConfig,
  tripId: string,
): Promise<ResolvedPrompt> {
  const existing = await db
    .select()
    .from(prompts)
    .where(eq(prompts.promptName, config.promptName));
  if (existing.length === 0) await seedDefaultPrompt(db, config.promptName);

  const all = await db
    .select()
    .from(prompts)
    .where(and(eq(prompts.promptName, config.promptName), eq(prompts.active, true)))
    .orderBy(desc(prompts.version), prompts.variant);
  if (all.length === 0) {
    throw new Error(`No active prompt found for ${config.promptName}.`);
  }

  let selection: ResolvedPrompt["selection"] = "default";
  let candidates = all.filter((row) => row.version === all[0].version);

  if (config.promptVersion > 0) {
    candidates = all.filter((row) => row.version === config.promptVersion);
    selection = "explicit_version";
  }
  if (config.promptVariant) {
    candidates = candidates.filter((row) => row.variant === config.promptVariant);
    selection = "env_override";
  }
  if (candidates.length === 0) {
    throw new Error("The configured prompt version or A/B variant is not active.");
  }

  const bucket = stableBucket({ tripId, promptName: config.promptName }, 100);
  const selected = candidates[weightedVariantIndex(candidates, bucket)];
  return {
    id: selected.id,
    name: selected.promptName,
    version: selected.version,
    variant: selected.variant,
    template: selected.promptTemplate,
    selection,
    bucket,
  };
}

export function buildPrompt(prompt: ResolvedPrompt, aggregation: unknown) {
  const rendered = renderPrompt(prompt.template, { aggregation });
  if (hasUnresolvedPromptPlaceholders(rendered)) {
    throw new Error("Prompt template contains unresolved placeholders.");
  }
  return rendered;
}
