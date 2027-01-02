"use server";

import { refresh } from "next/cache";
import { logError } from "@/lib/admin-content";
import { UUID } from "@/lib/mux";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PickResult = { ok: true } | { ok: false; message: string };

const UNAVAILABLE = "השיעור הזה לא זמין כרגע.";

/** Opens one free lesson. The quota and the access rules live in pick_trial_lesson, under the user's own session. */
export async function pickTrialLesson(lessonId: string): Promise<PickResult> {
  if (!UUID.test(lessonId)) return { ok: false, message: UNAVAILABLE };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("pick_trial_lesson", { p_lesson_id: lessonId });
  if (!error) {
    refresh();
    return { ok: true };
  }
  if (/trial_limit_reached/.test(error.message)) {
    refresh(); // the last place was taken in another tab
    return { ok: false, message: "כבר בחרת 5 שיעורים חינם." };
  }
  if (/trial_already_open/.test(error.message)) {
    refresh();
    return { ok: false, message: "הקורס הזה כבר פתוח לך, אין צורך לבחור." };
  }
  if (/trial_lesson_unavailable/.test(error.message)) return { ok: false, message: UNAVAILABLE };
  if (error.code === "42501") return { ok: false, message: "צריך להתחבר מחדש כדי לבחור שיעור." };
  logError("pickTrialLesson", lessonId, error);
  return { ok: false, message: "לא הצלחנו לפתוח את השיעור. נסו שוב בעוד רגע." };
}
