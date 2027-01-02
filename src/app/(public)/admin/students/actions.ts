"use server";

import { refresh } from "next/cache";
import { logError, SAVE_FAILED } from "@/lib/admin-content";
import { NOT_ALLOWED, type AdminFormState, type Fail } from "@/lib/auth/admin-action";
import { getCurrentUser } from "@/lib/auth/session";
import { emailError, readField } from "@/lib/auth/validate";
import { formatDate } from "@/lib/content";
import { UUID } from "@/lib/mux";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { accessEnd, findUserIdByEmail, MONTHS_MAX } from "./students";

/**
 * Admin grant and revoke of course access (manual payments until Sprint 7's webhook).
 * Entitlements are select-only for clients, so the write goes through the service role,
 * and only after the admin check (the table's design: written by server code only).
 */

/** Opens a course to a registered user for N months (default 24), as a purchase. */
export async function grantAccess(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const admin = await getCurrentUser();
  if (admin?.role !== "admin") return NOT_ALLOWED;

  const email = readField(formData, "email").trim().toLowerCase();
  const courseId = readField(formData, "courseId");
  const monthsRaw = readField(formData, "months").trim();
  const values = { email, courseId, months: monthsRaw };
  const fieldErrors: Record<string, string> = {};
  const months = Number(monthsRaw);
  const badEmail = emailError(email);
  if (badEmail) fieldErrors.email = badEmail;
  if (!UUID.test(courseId)) fieldErrors.courseId = "צריך לבחור קורס.";
  if (!Number.isInteger(months) || months < 1 || months > MONTHS_MAX) fieldErrors.months = `מספר חודשים שלם, בין 1 ל־${MONTHS_MAX}.`;
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors, values };

  try {
    const service = createSupabaseAdminClient();
    const userId = await findUserIdByEmail(service, email);
    if (!userId) {
      return { ok: false, values, fieldErrors: { email: "אין משתמש רשום עם המייל הזה. התלמיד צריך קודם להירשם לאתר עם אותו מייל." } };
    }
    const { data: course, error: courseError } = await service.from("courses").select("id").eq("id", courseId).maybeSingle();
    if (courseError) throw courseError;
    if (!course) return { ok: false, values, fieldErrors: { courseId: "הקורס לא נמצא." } };

    // One active grant per user and course: a second click or a repeat payment shows the existing one.
    // shortcut: check-then-insert can race on two simultaneous submits; revokeAccess ends every duplicate, so none survives a revoke.
    const now = new Date();
    const { data: active, error: activeError } = await service
      .from("entitlements")
      .select("ends_at")
      .eq("user_id", userId)
      .eq("course_id", courseId)
      .eq("kind", "purchase")
      .lte("starts_at", now.toISOString())
      .or(`ends_at.is.null,ends_at.gt.${now.toISOString()}`)
      .limit(1)
      .maybeSingle();
    // A failed check must not read as "no access yet".
    if (activeError) throw activeError;
    if (active) {
      const until = active.ends_at ? `עד ${formatDate(active.ends_at)}` : "ללא הגבלת זמן";
      return { ok: false, values, message: `לתלמיד הזה כבר יש גישה לקורס, ${until}. כדי להאריך, בטלו את הגישה ותנו אותה מחדש.` };
    }

    const { error } = await service.from("entitlements").insert({
      user_id: userId,
      course_id: courseId,
      kind: "purchase",
      starts_at: now.toISOString(),
      ends_at: accessEnd(now, months).toISOString(),
      source: `admin-grant:${admin.id}`,
    });
    if (error) throw error;
  } catch (e) {
    logError("grantAccess", courseId, e);
    return { ok: false, values, message: SAVE_FAILED };
  }
  refresh();
  return { ok: true, message: `הגישה נפתחה ל־${email}.` };
}

/**
 * Ends the student's access to the grant's course now: every active manual purchase of that course, so a duplicate
 * can't keep it open. Paid purchases (rows with an order) are never ended here. A row that is not a course purchase ends alone. Rows stay, so the history is kept.
 */
export async function revokeAccess(id: string): Promise<{ ok: true } | Fail> {
  if ((await getCurrentUser())?.role !== "admin") return NOT_ALLOWED;
  if (!UUID.test(id)) return { ok: false, message: "הגישה לא נמצאה" };
  const service = createSupabaseAdminClient();
  const { data: grant, error: readError } = await service
    .from("entitlements")
    .select("user_id, course_id, kind, order_id")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    logError("revokeAccess", id, readError);
    return { ok: false, message: SAVE_FAILED };
  }
  if (!grant) return { ok: false, message: "הגישה לא נמצאה" };
  // A paid purchase ends only through "mark as refunded" at /admin/orders, which records it on the order.
  if (grant.order_id) return { ok: false, message: "זו רכישה. ביטול דרך רכישות." };

  const now = new Date().toISOString();
  const active = service
    .from("entitlements")
    .update({ ends_at: now })
    .lt("starts_at", now)
    .or(`ends_at.is.null,ends_at.gt.${now}`);
  const { data, error } = await (
    grant.kind === "purchase" && grant.course_id
      ? active.eq("user_id", grant.user_id).eq("course_id", grant.course_id).eq("kind", "purchase").is("order_id", null)
      : active.eq("id", id)
  ).select("id");
  if (error) {
    logError("revokeAccess", id, error);
    return { ok: false, message: SAVE_FAILED };
  }
  if (!data.length) return { ok: false, message: "הגישה כבר הסתיימה. רעננו את הדף." };
  refresh();
  return { ok: true };
}
