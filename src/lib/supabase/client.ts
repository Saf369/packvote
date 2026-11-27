import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseEnv } from "@/lib/supabase/env";

/** Browser-only Supabase client. Safe for public anon/publishable keys. */
export function createClient() {
  const { url, key } = getSupabaseEnv();

  return createBrowserClient(url, key, {
    cookies: {
      getAll() {
        return document.cookie
          .split(";")
          .filter(Boolean)
          .map((item) => {
            const [name, ...rest] = item.trim().split("=");
            return { name, value: rest.join("=") };
          });
      },
      setAll(cookiesToSet) {
        // The SSR proxy owns auth cookie writes. Browser writes are ignored so
        // tokens never become readable by JavaScript.
        void cookiesToSet;
      },
    },
  });
}
