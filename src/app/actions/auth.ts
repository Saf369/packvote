"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";

import { getSiteUrl } from "@/lib/app-env";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { sendPasswordResetEmail } from "@/lib/auth/email";
import {
  clearSessionCookie,
  consumePasswordResetToken,
  createPasswordResetToken,
  createSession,
  deleteSessionByToken,
  getSessionToken,
  setSessionCookie,
} from "@/lib/auth/session";
import {
  emailSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  toFieldErrors,
  type AuthState,
} from "@/lib/auth/validation";
import { getDb } from "@/lib/db";
import { profiles, sessions } from "@/lib/db/schema";

function friendlyError(message: string) {
  const normalized = message.toLowerCase();
  if (normalized.includes("unique") || normalized.includes("constraint failed")) {
    return "An account with that email already exists. Try signing in instead.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  return "Something went wrong. Please try again.";
}

export async function signInAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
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

  const db = await getDb();
  const email = parsed.data.email.toLowerCase();
  const rows = await db
    .select({ id: profiles.id, passwordHash: profiles.passwordHash })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  const profile = rows[0];
  if (!profile || !(await verifyPassword(parsed.data.password, profile.passwordHash))) {
    return { status: "error", message: "That email and password combination is not correct." };
  }

  await setSessionCookie(await createSession(profile.id));
  redirect("/dashboard");
}

export async function signUpAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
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

  const db = await getDb();
  const email = parsed.data.email.toLowerCase();
  const existing = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  if (existing.length > 0) {
    return {
      status: "error",
      message: "An account with that email already exists. Try signing in instead.",
    };
  }

  try {
    const id = crypto.randomUUID();
    await db.insert(profiles).values({
      id,
      fullName: parsed.data.fullName,
      email,
      passwordHash: await hashPassword(parsed.data.password),
      emailVerifiedAt: new Date().toISOString(),
    });
    await setSessionCookie(await createSession(id));
  } catch (error) {
    return {
      status: "error",
      message: friendlyError(error instanceof Error ? error.message : "Unknown error"),
    };
  }

  redirect("/dashboard");
}

export async function forgotPasswordAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = emailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      errors: toFieldErrors(parsed.error),
    };
  }

  const db = await getDb();
  const email = parsed.data.email.toLowerCase();
  const rows = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  if (rows[0]) {
    const token = await createPasswordResetToken(rows[0].id);
    const resetUrl = `${getSiteUrl()}/reset-password?token=${encodeURIComponent(token)}`;
    await sendPasswordResetEmail({ to: email, resetUrl });
  }

  return {
    status: "success",
    message: "If that email has an account, a password reset link is on its way.",
  };
}

export async function updatePasswordAction(
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> {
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

  const token = String(formData.get("token") ?? "");
  if (token.length < 32) {
    return {
      status: "error",
      message: "Your reset link is invalid or expired. Request a new one.",
    };
  }

  const userId = await consumePasswordResetToken(token);
  if (!userId) {
    return {
      status: "error",
      message: "Your reset link is invalid or expired. Request a new one.",
    };
  }

  const db = await getDb();
  await db
    .update(profiles)
    .set({ passwordHash: await hashPassword(parsed.data.password) })
    .where(eq(profiles.id, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await clearSessionCookie();

  redirect("/login");
}

export async function signOutAction() {
  const token = await getSessionToken();
  if (token) await deleteSessionByToken(token);
  await clearSessionCookie();
  redirect("/login");
}
