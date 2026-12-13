"use client";

import { useActionState, useState } from "react";
import { ArrowLink } from "@/components/ui/arrow-link";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import { AUDIENCE_MAX, type ContentStatus } from "@/lib/content";
import { setCourseStatus, updateCourse } from "../actions";
import { StatusStrip } from "../status-strip";

export type CourseFields = {
  id: string;
  title: string;
  slug: string;
  description: string;
  audience: string;
  /** Shekels as typed in the form, "" while no price is set. */
  price: string;
  status: ContentStatus;
};

/** Price and audience line are both required to publish (the audience is the hook on the public notice, decisions.md #29). */
function publishBlocked({ price, audience }: { price: string; audience: string }): string | null {
  const missing = [!price && "לקבוע מחיר", !audience.trim() && "לכתוב למי הקורס מתאים"].filter(Boolean);
  return missing.length ? `כדי לפרסם צריך ${missing.join(" ו")} ולשמור.` : null;
}

/** The status strip and the course form share one "unsaved changes" flag, so a status change never skips a save. */
export function CourseEditor({ course }: { course: CourseFields }) {
  const [state, formAction, pending] = useActionState(updateCourse.bind(null, course.id), { ok: false });
  const formRef = useFocusFirstInvalid(state);
  const [dirty, setDirty] = useState(false);
  // A successful save clears the flag; checked on each new action result, during render (no effect).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setDirty(false);
  }

  const v = state.values ?? course;
  return (
    <>
      <StatusStrip
        status={course.status}
        noun="הקורס"
        setStatus={(to) => setCourseStatus(course.id, to)}
        dirty={dirty}
        publishBlocked={publishBlocked(course)}
      >
        <ArrowLink href={`/admin/courses/${course.id}/preview`}>תצוגה מקדימה</ArrowLink>
      </StatusStrip>

      <form
        ref={formRef}
        action={formAction}
        noValidate
        onInput={() => setDirty(true)}
        aria-labelledby="course-form-title"
        className="mt-10 space-y-6"
      >
        <h2 id="course-form-title" className="font-display text-[2.75rem] leading-[0.92]">
          פרטי הקורס
        </h2>
        {state.message && <FormMessage tone={state.ok ? "notice" : "error"}>{state.message}</FormMessage>}
        {/* Locked while saving: when the save finishes React resets the fields to the saved values, so text typed meanwhile would be lost. */}
        <fieldset disabled={pending} className="min-w-0 space-y-6">
          <Field label="כותרת" name="title" defaultValue={v.title} error={state.fieldErrors?.title} maxLength={120} />
          <Field
            label="כתובת באתר"
            name="slug"
            dir="ltr"
            defaultValue={v.slug}
            error={state.fieldErrors?.slug}
            hint={
              course.status === "published"
                ? "הקורס מפורסם: שינוי הכתובת ישבור קישורים ששותפו."
                : "אותיות באנגלית, ספרות ומקפים, למשל puppy-training"
            }
          />
          <Field
            label="למי הקורס מתאים"
            name="audience"
            required={false}
            defaultValue={v.audience}
            error={state.fieldErrors?.audience}
            maxLength={AUDIENCE_MAX}
            hint={`שורה קצרה, עד ${AUDIENCE_MAX} תווים, שמופיעה באותיות גדולות בראש כרטיס הקורס באתר, למשל: גור חדש בבית? צריך אותה כדי לפרסם.`}
          />
          <Field
            label="תיאור"
            name="description"
            multiline
            required={false}
            defaultValue={v.description}
            error={state.fieldErrors?.description}
            hint="שורה ריקה מתחילה פסקה חדשה."
          />
          <Field
            label="מחיר בשקלים"
            name="price"
            inputMode="decimal"
            required={false}
            defaultValue={v.price}
            error={state.fieldErrors?.price}
            hint="למשל 149 או 149.90. בלי מחיר אפשר לשמור, אבל לא לפרסם."
          />
        </fieldset>
        <SubmitButton>שמירת פרטי הקורס</SubmitButton>
      </form>
    </>
  );
}
