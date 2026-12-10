import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { readSupabasePublicEnv } from "@/lib/env";

/**
 * Session-less client for public pages: publishable key, no cookies, so it always reads as anon
 * and RLS returns published catalog rows only. Safe inside "use cache" because it depends on no user.
 * Returns null when Supabase isn't configured, so public pages show their empty state.
 */
export function createSupabasePublicClient() {
  const env = readSupabasePublicEnv();
  if (!env) return null;
  return createClient<Database>(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
