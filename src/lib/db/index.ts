import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1Database } from "@cloudflare/workers-types";
import { drizzle } from "drizzle-orm/d1";

import * as schema from "./schema";

export function createDb(database: D1Database) {
  return drizzle(database, { schema });
}

/** Returns a Drizzle client bound to the app's existing Cloudflare D1 database. */
export async function getDb() {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.DB) {
    throw new Error("D1 binding `DB` is not configured in wrangler.jsonc.");
  }
  return createDb(env.DB);
}

export { schema };
