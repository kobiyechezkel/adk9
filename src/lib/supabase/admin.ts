import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { requireSupabasePublicEnv } from "@/lib/env";

/**
 * Service-role client: BYPASSES RLS. Server-only. Use only for trusted server work
 * (payment webhooks, admin assignment, delivery jobs), and never pass user input into it unchecked.
 * Exception: admin-checked server code may call apply_video_status through it (src/lib/apply-video-status.ts).
 * Admin-checked /admin/students also uses it to grant and revoke entitlements and to read user emails.
 * Payments (Sprint 7): confirmPayment (src/lib/payments.ts) uses it from the Cardcom webhook and from
 * /checkout/result and the checkout action, which pass only an order id just read through the buyer's own session (RLS),
 * and Cardcom's answer decides the outcome. Admin-checked /admin/orders actions and its email list use it too.
 */
export function createSupabaseAdminClient() {
  const { url } = requireSupabasePublicEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set (server-only, see .env.example).");
  }
  return createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
