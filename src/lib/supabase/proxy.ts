import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isGuardedPath, loginRedirectPath } from "@/lib/auth/guard";
import { safeReturnTo } from "@/lib/auth/return-to";
import { readSupabasePublicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Refreshes the Supabase session cookies on every page request and sends guests away from
 * guarded areas. Pages and server actions still check the user themselves (requireUser /
 * requireAdmin): the proxy is the first gate, not the only one.
 */
export async function updateSession(request: NextRequest) {
  const guarded = isGuardedPath(request.nextUrl.pathname);
  const hasSessionCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  const env = readSupabasePublicEnv();

  // Public page and nobody signed in: nothing to refresh, nothing to check.
  if (!guarded && !hasSessionCookie) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  let signedIn = false;

  if (env && hasSessionCookie) {
    const supabase = createServerClient<Database>(env.url, env.anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        },
      },
    });

    // Keep this call directly after createServerClient (Supabase SSR guidance): it validates the
    // JWT and refreshes an expired session. Never trust getSession() on the server.
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  }

  if (guarded && !signedIn) {
    // No keys configured also lands here: guarded areas fail closed.
    const redirect = NextResponse.redirect(new URL(loginRedirectPath(request.nextUrl.pathname, request.nextUrl.search), request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  // "Start free" on the home page links to registration for everyone: whoever already has an account goes on.
  if (signedIn && request.method === "GET" && request.nextUrl.pathname === "/register") {
    const redirect = NextResponse.redirect(new URL(safeReturnTo(request.nextUrl.searchParams.get("next"), "/learn"), request.url));
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  if (guarded) response.headers.set("Cache-Control", "private, no-store");
  return response;
}
