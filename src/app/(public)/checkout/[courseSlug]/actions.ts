"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { logError } from "@/lib/admin-content";
import { loginRedirectPath } from "@/lib/auth/guard";
import { createLowProfile, currentTerminal, paymentsOpenToAll } from "@/lib/cardcom";
import { courseWithLessons, openOrder } from "@/lib/learn";
import { confirmPayment, type ConfirmResult } from "@/lib/payments";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Opens Cardcom's hosted payment page for one course (design: docs/designs/sprint-7-payments-draft.md, step 9).
 * The price comes from the course row inside create_order, never from the form.
 */

export type CheckoutState = { error?: string; hasAccess?: boolean };

const ALREADY_HAS_ACCESS = "כבר יש לך גישה לקורס הזה.";
const COURSE_UNAVAILABLE = "הקורס לא זמין לרכישה כרגע.";
const CHECKOUT_FAILED = "לא הצלחנו לפתוח את דף התשלום. נסו שוב בעוד רגע.";
const TEST_ONLY = "באתר הזה התשלום פתוח רק לבדיקות של מנהל האתר.";
const IN_REVIEW = "התשלום שלך על הקורס התקבל ונמצא בבדיקה. אין צורך לשלם שוב.";

/** Maps a create_order error to the message the buyer sees; null for anything unexpected. */
function checkoutError(error: { message: string }): CheckoutState | null {
  if (/order_already_has_access/.test(error.message)) return { error: ALREADY_HAS_ACCESS, hasAccess: true };
  if (/order_course_unavailable/.test(error.message)) return { error: COURSE_UNAVAILABLE };
  return null;
}

/** The request's own origin, so each Deploy Preview gets its own webhook (decisions.md #31). */
async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}

// Takes no form data at all: the bound slug is the only input, so no price can come from the browser.
export async function startCheckout(courseSlug: string): Promise<CheckoutState> {
  const supabase = await createSupabaseServerClient();
  // getUser, not the JWT claims: a session signed out elsewhere must not start a payment.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(loginRedirectPath(`/checkout/${courseSlug}`));

  const profile = await supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle();
  if (profile.error) {
    logError("checkout", user.id, profile.error);
    return { error: CHECKOUT_FAILED };
  }
  // Outside Live, a test-card payment would open real access in the shared database: admins only.
  if (!paymentsOpenToAll() && profile.data?.role !== "admin") return { error: TEST_ONLY };

  const course = await courseWithLessons(courseSlug);
  if (!course) return { error: COURSE_UNAVAILABLE };
  // A payment under review is already made; a second order would charge twice.
  const open = await openOrder(user.id, course.id);
  if (open?.review) return { error: IN_REVIEW };
  if (open) {
    // An earlier page may be paid but not yet confirmed: ask Cardcom before opening another one.
    // The id was just read through the buyer's own RLS session (admin-client rule in CLAUDE.md).
    let result: ConfirmResult;
    try {
      result = await confirmPayment(open.id);
    } catch (error) {
      logError("checkout", open.id, error);
      return { error: CHECKOUT_FAILED };
    }
    // The result page shows the course link, or the review message if the course was unpublished meanwhile.
    if (result === "paid" || result === "already_paid") redirect(`/checkout/result?order=${open.id}`);
    if (result === "in_review" || result === "mismatch" || result === "conflict") return { error: IN_REVIEW };
    // shortcut: "unfinished" also covers a check skipped by confirmPayment's 10-second throttle; within 15 minutes
    // create_order reuses the same page anyway, so a second charge needs both to coincide.
  }

  let orderId = "";
  let pageUrl: string;
  try {
    const created = await supabase.rpc("create_order", { p_course_id: course.id, p_terminal: currentTerminal() });
    if (created.error) {
      const known = checkoutError(created.error);
      if (known) return known;
      throw created.error;
    }
    const row = created.data?.[0];
    if (!row) throw new Error("create_order returned no row");
    orderId = row.id;

    if (row.page_url) {
      pageUrl = row.page_url;
    } else {
      const order = await supabase.from("orders").select("amount_agorot, course_title").eq("id", orderId).single();
      if (order.error) throw order.error;
      const email = user.email ?? "";
      const origin = await requestOrigin();
      const back = `${origin}/checkout/result?order=${orderId}`;
      const page = await createLowProfile({
        orderId,
        amountAgorot: order.data.amount_agorot,
        productName: order.data.course_title,
        buyer: { name: profile.data?.full_name?.trim() || email, email },
        urls: { success: back, failed: back, webhook: `${origin}/api/webhooks/cardcom?order=${orderId}` },
      });
      const saved = await supabase.rpc("set_order_low_profile", {
        p_order_id: orderId,
        p_low_profile_id: page.lowProfileId,
        p_page_url: page.url,
      });
      if (saved.error) {
        // Another tab reserved the same order and saved its page first: go to that page, never to ours.
        if (!/order_not_settable/.test(saved.error.message)) throw saved.error;
        const winner = await supabase.from("orders").select("cardcom_page_url").eq("id", orderId).single();
        if (winner.error || !winner.data.cardcom_page_url) throw saved.error;
        pageUrl = winner.data.cardcom_page_url;
      } else {
        pageUrl = page.url;
      }
    }
  } catch (error) {
    logError("checkout", orderId || course.id, error);
    return { error: CHECKOUT_FAILED };
  }
  // Outside the try: redirect() works by throwing.
  redirect(pageUrl);
}
