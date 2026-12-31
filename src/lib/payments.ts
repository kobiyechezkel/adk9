import "server-only";
import { currentTerminal, getLpResult } from "@/lib/cardcom";
import { UUID } from "@/lib/mux";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * The one verification path shared by the Cardcom webhook, the result page and the admin check button
 * (design: docs/designs/sprint-7-payments-draft.md, step 5). Only Cardcom's GetLpResult answer opens access,
 * and only the confirm_order_payment database function writes. Network and database errors are thrown,
 * so the webhook can answer 500 and Cardcom retries.
 */

/** [open: decisions.md #14] How long a purchase opens the course. */
export const ACCESS_MONTHS = 24;

export type ConfirmResult =
  | "paid"
  | "already_paid"
  | "refunded"
  | "in_review"
  | "not_paid"
  | "unfinished"
  | "mismatch"
  | "conflict"
  | "other_terminal"
  | "unknown_order";

const FROM_DATABASE = new Set<ConfirmResult>(["paid", "already_paid", "refunded", "mismatch", "conflict"]);

export async function confirmPayment(rawOrderId: string): Promise<ConfirmResult> {
  if (!UUID.test(rawOrderId)) return "unknown_order";
  // UUID matches any case, Cardcom echoes ReturnValue in lower case: compare like with like.
  const orderId = rawOrderId.toLowerCase();
  const admin = createSupabaseAdminClient();

  const { data: order, error } = await admin
    .from("orders")
    .select("id, status, needs_review, review_reasons, cardcom_terminal, cardcom_low_profile_id")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!order) return "unknown_order";

  // Settled or parked orders never call Cardcom.
  if (order.cardcom_terminal !== currentTerminal()) return "other_terminal";
  if (order.status === "paid") return "already_paid";
  if (order.status === "refunded") return "refunded";
  if (order.needs_review) return "in_review";
  // Kobi marked it handled ("סמן כטופל"): asking Cardcom again would only flag the same answer again.
  if (order.review_reasons.length) return "unfinished";
  if (!order.cardcom_low_profile_id) return "unfinished";

  // At most one Cardcom call per order every 10 seconds.
  const claim = await admin.rpc("claim_order_check", { p_order_id: orderId });
  if (claim.error) throw new Error(claim.error.message);
  if (claim.data !== true) return "unfinished";

  const result = await getLpResult(order.cardcom_low_profile_id);
  if (result.outcome !== "paid") return result.outcome;
  // getLpResult says paid only when both ResponseCodes are 0; the order id and a transaction id must also match up.
  if (
    result.returnValue !== orderId ||
    !result.transactionId ||
    !result.lowProfileId ||
    result.amountAgorot === undefined ||
    !result.currency
  ) {
    // Paid, but the answer can't be applied: access stays closed and Kobi sees the order under review.
    const flag = await admin.rpc("flag_order_malformed", { p_order_id: orderId });
    if (flag.error) throw new Error(flag.error.message);
    return flag.data ? "in_review" : "unfinished";
  }

  const confirm = await admin.rpc("confirm_order_payment", {
    p_order_id: orderId,
    p_low_profile_id: result.lowProfileId,
    p_transaction_id: result.transactionId,
    p_amount_agorot: result.amountAgorot,
    p_currency: result.currency,
    p_document_number: result.documentNumber ?? "",
    p_access_months: ACCESS_MONTHS,
  });
  if (confirm.error) throw new Error(confirm.error.message);
  // The generated type says string; it is null for an order that vanished between the read and the call.
  const status = confirm.data as string | null;
  if (status === null) return "unknown_order";
  if (!FROM_DATABASE.has(status as ConfirmResult)) throw new Error(`confirm_order_payment returned ${status}`);
  return status as ConfirmResult;
}
