import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** The course access Kobi sells: 24 months from purchase (the Arik landing page FAQ). */
export const DEFAULT_MONTHS = 24;
export const MONTHS_MAX = 60;

/** `months` calendar months after `from`; a day the target month lacks becomes its last day (31 Jan + 1 → 28/29 Feb). */
export function accessEnd(from: Date, months: number): Date {
  const end = new Date(from);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}

const PER_PAGE = 1000;

/**
 * Every auth user's id → email, through the service role (profiles has no email column).
 * shortcut: reads all users page by page; fine for hundreds, move to an email lookup in SQL past a few thousand.
 */
export async function userEmails(service: SupabaseClient<Database>): Promise<Map<string, string>> {
  const emails = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error) throw error;
    for (const u of data.users) if (u.email) emails.set(u.id, u.email.toLowerCase());
    if (data.users.length < PER_PAGE) return emails;
  }
}

export async function findUserIdByEmail(service: SupabaseClient<Database>, email: string): Promise<string | null> {
  for (const [id, e] of await userEmails(service)) if (e === email) return id;
  return null;
}
