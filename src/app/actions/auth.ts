"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import {
  emailSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  toFieldErrors,
  type AuthState,
} from "@/lib/auth/validation";
import { getSiteUrl, hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

function notConfigured(): AuthState {
  return {
    status: "error",
    message:
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
  };
}

function friendlyError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "That email and password combination is not correct.";
  }
  if (normalized.includes("user already registered")) {
    return "An account with that email already exists. Try signing in instead.";
  }
  if (normalized.includes("password should be")) {
    return "Choose a longer password with letters and numbers.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  return "Something went wrong. Please try again.";
}

async function getOrigin() {
  const headerList = await headers();
  return headerList.get("origin")?.replace(/\/$/, "") || getSiteUrl();
}

async function ensureProfile(fullName?: string) {
  if (!hasSupabaseEnv()) return;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  await supabase.from("profiles").upsert(
    {
      id: user.id,
      full_name:
        fullName ??
        String(user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "Traveler"),
      email: user.email ?? "",
    },
    { onConflict: "id" },
  );
}

export async function signInAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  if (!hasSupabaseEnv()) return notConfigured();

  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      errors: toFieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { status: "error", message: friendlyError(error.message) };
  }

  await ensureProfile();
  redirect("/dashboard");
}

export async function signUpAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  if (!hasSupabaseEnv()) return notConfigured();

  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      errors: toFieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${await getOrigin()}/auth/confirm`,
    },
  });

  if (error) {
    return { status: "error", message: friendlyError(error.message) };
  }

  if (data.session) {
    await ensureProfile(parsed.data.fullName);
    redirect("/dashboard");
  }

  return {
    status: "success",
    message:
      "Account created. Check your inbox to confirm your email, then sign in.",
  };
}

export async function forgotPasswordAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  if (!hasSupabaseEnv()) return notConfigured();

  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      errors: toFieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${await getOrigin()}/auth/callback?next=/reset-password`,
    },
  );

  if (error) {
    return { status: "error", message: friendlyError(error.message) };
  }

  return {
    status: "success",
    message:
      "If that email has an account, a password reset link is on its way.",
  };
}

export async function updatePasswordAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  if (!hasSupabaseEnv()) return notConfigured();

  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      errors: toFieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "Your reset link is invalid or expired. Request a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { status: "error", message: friendlyError(error.message) };
  }

  redirect("/dashboard");
}

export async function signOutAction() {
  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
