import "server-only";

import { cookies } from "next/headers";
import {
  createServerClient,
  parseCookieHeader,
  serializeCookieHeader,
} from "@supabase/ssr";
import type { NextResponse } from "next/server";

import { getSupabaseEnv } from "@/lib/supabase/env";

type ClientOptions = {
  /** Extra headers forwarded to Supabase, e.g. a participant invite token. */
  headers?: Record<string, string>;
};

/**
 * Server Component / Server Action client.
 *
 * Reads the request cookies on every call. Because Server Components cannot
 * write cookies, setAll is best-effort here; src/proxy.ts refreshes sessions
 * and writes the authenticated cookie on every request.
 */
export async function createClient(options?: ClientOptions) {
  const { url, key } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options: cookieOptions }) => {
            cookieStore.set(name, value, cookieOptions);
          });
        } catch {
          // Called from a Server Component; the proxy handles the refresh.
        }
      },
    },
    global: options?.headers ? { headers: options.headers } : undefined,
  });
}

/** Route Handler client that can write cookies and cache headers to a response. */
export function createRouteClient(
  request: Request,
  response: NextResponse,
  options?: ClientOptions,
) {
  const { url, key } = getSupabaseEnv();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return parseCookieHeader(request.headers.get("cookie") ?? "").map(
          ({ name, value }) => ({ name, value: value ?? "" }),
        );
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options: cookieOptions }) => {
          response.headers.append(
            "set-cookie",
            serializeCookieHeader(name, value, cookieOptions),
          );
        });
        Object.entries(headers).forEach(([header, value]) => {
          response.headers.set(header, value);
        });
      },
    },
    global: options?.headers ? { headers: options.headers } : undefined,
  });
}
