import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createRouteClient } from "@/lib/supabase/server";

const allowedTypes: EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
];

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type") as EmailOtpType | null;
  const redirectTarget =
    rawType === "recovery" ? "/reset-password" : "/dashboard";
  const response = NextResponse.redirect(new URL(redirectTarget, url.origin));

  if (!hasSupabaseEnv() || !tokenHash || !rawType || !allowedTypes.includes(rawType)) {
    return NextResponse.redirect(new URL("/login?error=confirm", url.origin));
  }

  const supabase = createRouteClient(request, response);
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: rawType,
  });

  if (error) {
    return NextResponse.redirect(new URL("/login?error=confirm", url.origin));
  }

  return response;
}
