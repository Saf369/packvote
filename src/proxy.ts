import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv, hasSupabaseEnv } from "@/lib/supabase/env";

const protectedPrefixes = ["/dashboard", "/trips"];
const authPages = ["/login", "/signup", "/forgot-password"];

function copyAuthState(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  ["cache-control", "expires", "pragma"].forEach((header) => {
    const value = source.headers.get(header);
    if (value) target.headers.set(header, value);
  });
  return target;
}

export async function proxy(request: NextRequest) {
  if (!hasSupabaseEnv()) return NextResponse.next();

  const { url, key } = getSupabaseEnv();
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([header, value]) => {
          supabaseResponse.headers.set(header, value);
        });
      },
    },
  });

  // Verifies the JWT signature on every matched request. Never trust
  // getSession() in proxy; cookies are client-writable.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const pathname = request.nextUrl.pathname;
  const isProtected = protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isPreview = pathname.startsWith("/trips/preview");
  const isAuthPage = authPages.includes(pathname);

  if (isProtected && !isPreview && !userId) {
    const loginUrl = new URL("/login", request.nextUrl);
    loginUrl.searchParams.set("next", pathname);
    return copyAuthState(
      supabaseResponse,
      NextResponse.redirect(loginUrl),
    );
  }

  if (isAuthPage && userId) {
    return copyAuthState(
      supabaseResponse,
      NextResponse.redirect(new URL("/dashboard", request.nextUrl)),
    );
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/trips/:path*",
    "/login",
    "/signup",
    "/forgot-password",
  ],
};
