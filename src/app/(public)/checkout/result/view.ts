import type { ConfirmResult } from "@/lib/payments";

export type ResultView = "paid" | "not_paid" | "unfinished" | "review" | "refunded";

/** The mapping table in design step 11: the order's stored state first, then the check that just ran. */
export function viewFor(
  order: { status: "pending" | "paid" | "refunded"; needs_review: boolean; review_reasons: string[] },
  result: ConfirmResult | null,
): ResultView {
  // Paid, but the course was archived or unpublished during the payment: it shows no lessons, so don't say it's open.
  // Other reasons on a paid order (duplicate purchase, no invoice number) leave the course open: still "paid".
  if (order.status === "paid") return order.review_reasons.includes("course_unavailable") ? "review" : "paid";
  if (order.status === "refunded") return "refunded";
  // Reasons stay after "handled", and confirmPayment then skips Cardcom: "check again" would do nothing.
  if (order.needs_review || order.review_reasons.length > 0 || result === "in_review" || result === "mismatch" || result === "conflict") return "review";
  if (result === "not_paid") return "not_paid";
  return "unfinished";
}
