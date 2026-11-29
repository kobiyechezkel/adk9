// Public env (safe in the browser). Next inlines NEXT_PUBLIC_* only when accessed literally,
// so read each variable by name rather than via a dynamic key.

export type SupabasePublicEnv = { url: string; anonKey: string };

export function readSupabasePublicEnv(
  env: { url?: string; anonKey?: string } = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
): SupabasePublicEnv | null {
  const url = env.url?.trim();
  const anonKey = env.anonKey?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

/** Like readSupabasePublicEnv but throws a clear error when Supabase is not configured. */
export function requireSupabasePublicEnv(): SupabasePublicEnv {
  const env = readSupabasePublicEnv();
  if (!env) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local (see .env.example).",
    );
  }
  return env;
}

export function isSupabaseConfigured(): boolean {
  return readSupabasePublicEnv() !== null;
}
