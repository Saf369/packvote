import "server-only";

import { cookies, headers } from "next/headers";

import { getDb } from "@/lib/db";
import { passwordResetTokens, profiles, sessions } from "@/lib/db/schema";
import { and, eq, gt, isNull } from "drizzle-orm";

import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "./constants";
import { randomToken, sha256Hex } from "./crypto";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
};

function expiryFromNow() {
  return new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();
}

export async function createSession(userId: string) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const requestHeaders = await headers();
  const now = new Date().toISOString();
  const db = await getDb();

  await db.insert(sessions).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt: expiryFromNow(),
    createdAt: now,
    lastSeenAt: now,
    userAgent: requestHeaders.get("user-agent"),
    ipAddress: requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
  });

  return token;
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function getSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE)?.value ?? null;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = await getSessionToken();
  if (!token) return null;

  const tokenHash = await sha256Hex(token);
  const db = await getDb();
  const rows = await db
    .select({
      sessionId: sessions.id,
      userId: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(sessions)
    .innerJoin(profiles, eq(profiles.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date().toISOString())))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  await db
    .update(sessions)
    .set({ lastSeenAt: new Date().toISOString() })
    .where(eq(sessions.id, row.sessionId));

  return {
    id: row.userId,
    email: row.email,
    fullName: row.fullName,
    avatarUrl: row.avatarUrl,
  };
}

export async function deleteSessionByToken(token: string) {
  const tokenHash = await sha256Hex(token);
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function createPasswordResetToken(userId: string) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const db = await getDb();
  await db.insert(passwordResetTokens).values({
    id: crypto.randomUUID(),
    userId,
    tokenHash,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
  });
  return token;
}

export async function consumePasswordResetToken(token: string) {
  const tokenHash = await sha256Hex(token);
  const db = await getDb();
  const rows = await db
    .select({
      id: passwordResetTokens.id,
      userId: passwordResetTokens.userId,
    })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, new Date().toISOString()),
      ),
    )
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  await db
    .update(passwordResetTokens)
    .set({ usedAt: new Date().toISOString() })
    .where(eq(passwordResetTokens.id, row.id));

  return row.userId;
}
