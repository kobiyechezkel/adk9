import "server-only";
import { getCurrentUser } from "@/lib/auth/session";

/**
 * Shared by admin server actions. Actions return a result instead of redirecting:
 * requireAdmin() is for page access, isAdmin() for actions.
 */

export type Fail = { ok: false; message: string };

export const NOT_ALLOWED: Fail = { ok: false, message: "אין הרשאה" };

/** The useActionState shape of admin forms. `values` echoes the input back so it survives an error. */
export type AdminFormState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

export async function isAdmin(): Promise<boolean> {
  return (await getCurrentUser())?.role === "admin";
}
