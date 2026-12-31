"use server";

import { refresh } from "next/cache";
import { logError, SAVE_FAILED } from "@/lib/admin-content";
import { isAdmin, NOT_ALLOWED, type Fail } from "@/lib/auth/admin-action";
import { UUID } from "@/lib/mux";
import { confirmPayment } from "@/lib/payments";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Kobi's order actions. The functions they call are service_role only, so each action
 * goes through the admin client, and only after the admin check.
 */

export type OrderActionResult = { ok: true; message: string } | Fail;

const NOT_FOUND: Fail = { ok: false, message: "ההזמנה לא נמצאה" };

/** After Kobi refunded in Cardcom's dashboard: marks the order refunded and ends the access it opened. */
export async function markRefunded(orderId: string): Promise<OrderActionResult> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(orderId)) return NOT_FOUND;
  const { data, error } = await createSupabaseAdminClient().rpc("mark_order_refunded", { p_order_id: orderId });
  if (error) {
    logError("markRefunded", orderId, error);
    return { ok: false, message: SAVE_FAILED };
  }
  refresh();
  return data === "refunded" ? { ok: true, message: "סומן כהוחזר, הגישה נסגרה." } : { ok: false, message: "ההזמנה לא במצב שולם." };
}

/** Asks Cardcom once about a pending order whose webhook never settled it. */
export async function checkWithCardcom(orderId: string): Promise<OrderActionResult> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(orderId)) return NOT_FOUND;
  let result;
  try {
    result = await confirmPayment(orderId);
  } catch (e) {
    logError("checkWithCardcom", orderId, e);
    return { ok: false, message: "Cardcom לא זמינה כרגע. נסו שוב בעוד כמה דקות." };
  }
  refresh();
  switch (result) {
    case "paid":
    case "already_paid":
      return { ok: true, message: "התשלום אושר והגישה נפתחה." };
    case "not_paid":
      return { ok: true, message: "לפי Cardcom התשלום לא הושלם." };
    case "in_review":
    case "mismatch":
    case "conflict":
      return { ok: false, message: "נדרשת בדיקה, ראו את הסיבות בשורה." };
    case "refunded":
      return { ok: true, message: "ההזמנה כבר סומנה כהוחזרה." };
    case "unknown_order":
      return NOT_FOUND;
    case "other_terminal":
      return { ok: false, message: "ההזמנה נוצרה במסוף אחר, ואי אפשר לבדוק אותה מכאן." };
    default:
      return { ok: false, message: "אין עדיין תשובה סופית. נסו שוב בעוד דקה." };
  }
}

/** Clears the review flag once Kobi has dealt with the order. */
export async function markHandled(orderId: string): Promise<OrderActionResult> {
  if (!(await isAdmin())) return NOT_ALLOWED;
  if (!UUID.test(orderId)) return NOT_FOUND;
  const { error } = await createSupabaseAdminClient().rpc("clear_order_review", { p_order_id: orderId });
  if (error) {
    logError("markHandled", orderId, error);
    return { ok: false, message: SAVE_FAILED };
  }
  refresh();
  return { ok: true, message: "סומן כטופל." };
}
