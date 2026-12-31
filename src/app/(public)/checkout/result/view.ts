import type { ConfirmResult } from "@/lib/payments";

export type ResultView = "paid" | "not_paid" | "unfinished" | "review" | "refunded";

/** The mapping table in design step 11: the order's stored state first, then the check that just ran. */
export function viewFor(order: { status: "pending" | "paid" | "refunded"; needs_review: boolean }, result: ConfirmResult | null): ResultView {
  if (order.status === "paid") return "paid";
  if (order.status === "refunded") return "refunded";
  if (order.needs_review || result === "in_review" || result === "mismatch" || result === "conflict") return "review";
  if (result === "not_paid") return "not_paid";
  return "unfinished";
}
