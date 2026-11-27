"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  inviteTokenSchema,
  toFieldErrors,
  type AuthState,
} from "@/lib/auth/validation";
import { PARTICIPANT_COOKIE } from "@/lib/auth/participant";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

/**
 * Exchanges a raw invitation token for a server-verified trip id and stores the
 * token only in an HttpOnly cookie. The database stores only its SHA-256 hash.
 */
export async function joinTripAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  if (!hasSupabaseEnv()) {
    return {
      status: "error",
      message:
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
    };
  }

  const parsed = inviteTokenSchema.safeParse({ token: formData.get("token") });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Enter the full invitation token.",
      errors: toFieldErrors(parsed.error),
    };
  }

  const token = parsed.data.token;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", {
    p_token: token,
  });

  if (error || !data) {
    return {
      status: "error",
      message: "That invitation is invalid, expired, or already used.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set(PARTICIPANT_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect(`/trip/${encodeURIComponent(String(data))}`);
}
