import "server-only";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";
import { loginRedirectPath } from "./guard";

export type CurrentUser = {
  id: string;
  email: string | undefined;
  role: Database["public"]["Enums"]["app_role"];
  fullName: string | null;
};

/**
 * The signed-in user and their role, or null for a guest. Cached per request.
 * The JWT is verified (getClaims) and the role comes from the profile row, read under RLS.
 * shortcut: a session signed out on another device stays valid until its JWT expires (1h default);
 * use supabase.auth.getUser() where an action must see that immediately (e.g. payments, role changes).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!isSupabaseConfigured()) return null;
  // getClaims() reads the clock (token expiry). Under Cache Components a prerender can see the cookies,
  // so mark this as request-time work; otherwise Next fails with "unstable value Date.now()".
  await connection();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase.from("profiles").select("role, full_name").eq("id", claims.sub).maybeSingle();
  if (!profile) return null;
  return { id: claims.sub, email: claims.email, role: profile.role, fullName: profile.full_name };
});

/** For pages and actions that need a signed-in user. Guests go to the login page and come back to `next`. */
export async function requireUser(next: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginRedirectPath(next));
  return user;
}

/** For admin pages and actions. Guests go to login; signed-in non-admins get a 404, so the area's existence isn't confirmed. */
export async function requireAdmin(next = "/admin"): Promise<CurrentUser> {
  const user = await requireUser(next);
  if (user.role !== "admin") notFound();
  return user;
}
