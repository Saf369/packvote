import { NextResponse, type NextRequest } from "next/server";

import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createRouteClient } from "@/lib/supabase/server";

function safeNext(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return "/dashboard";
  }
  return value;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  const response = NextResponse.redirect(new URL(next, url.origin));

  if (!hasSupabaseEnv()) {
    return NextResponse.redirect(new URL("/login", url.origin));
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=missing-code", url.origin),
    );
  }

  const supabase = createRouteClient(request, response);
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL("/login?error=auth", url.origin));
  }

  return response;
}
