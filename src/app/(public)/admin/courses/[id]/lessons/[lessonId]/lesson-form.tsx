"use client";

import { useActionState, useState } from "react";
import { Ltr } from "@/components/ltr";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import type { ContentStatus } from "@/lib/content";
import { StatusStrip } from "../../../status-strip";
import { setLessonStatus, updateLesson } from "./lesson-actions";

/** `bodyVersion`: the text row's updated_at, "" before the first save (see updateLesson). */
export type LessonFields = { id: string; title: string; slug: string; body: string; bodyVersion: string; status: ContentStatus };

/** Status strip and lesson form, sharing the "unsaved changes" flag (as the course editor does). */
export function LessonEditor({
  lesson,
  videoProcessing,
  hasVideo,
  courseLive,
  courseSlug,
}: {
  lesson: LessonFields;
  videoProcessing: boolean;
  hasVideo: boolean;
  courseLive: boolean;
  courseSlug: string;
}) {
  const [state, formAction, pending] = useActionState(updateLesson.bind(null, lesson.id), { ok: false });
  const formRef = useFocusFirstInvalid(state);
  const [dirty, setDirty] = useState(false);
  // A successful save clears the flag; checked on each new action result, during render (no effect).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setDirty(false);
  }

  const v = state.values ?? lesson;
  // The version the text in this form came from: fixed when the form loads, and moved forward only by
  // this form's own saves (returned in state.values). A page refresh (a file removed, a video finishing)
  // brings newer props but leaves the typed text, so taking its version from props would let old text
  // overwrite a newer save. A reload starts over with fresh text and version together.
  const [loadedVersion] = useState(lesson.bodyVersion);
  const bodyVersion = state.values?.bodyVersion ?? loadedVersion;
  return (
    <>
      <StatusStrip
        status={lesson.status}
        noun="השיעור"
        setStatus={(to) => setLessonStatus(lesson.id, to)}
        dirty={dirty}
        // UI rule, not security (design §4): don't publish the older video by mistake while a new one processes.
        publishBlocked={videoProcessing ? "סרטון חדש עדיין בעיבוד. אפשר לפרסם כשהוא יהיה מוכן." : null}
        publishWarning={hasVideo ? null : "לשיעור אין עדיין סרטון. התלמידים יראו אותו בלי וידאו."}
        publishedLine={courseLive ? "השיעור מופיע ברשימת השיעורים של הקורס באתר." : "השיעור מפורסם, אבל יוצג באתר רק כשהקורס יפורסם."}
      />

      <form
        ref={formRef}
        action={formAction}
        noValidate
        onInput={() => setDirty(true)}
        aria-labelledby="lesson-form-title"
        className="mt-10 space-y-6"
      >
        <h2 id="lesson-form-title" className="font-display text-[2.75rem] leading-[0.92]">
          פרטי השיעור
        </h2>
        {state.message && <FormMessage tone={state.ok ? "notice" : "error"}>{state.message}</FormMessage>}
        {/* Locked while saving: when the save finishes React resets the fields to the saved values, so text typed meanwhile would be lost. */}
        <input type="hidden" name="bodyVersion" value={bodyVersion} />
        <fieldset disabled={pending} className="min-w-0 space-y-6">
          <Field label="כותרת" name="title" defaultValue={v.title} error={state.fieldErrors?.title} maxLength={120} />
          <Field
            label="טקסט השיעור"
            name="body"
            multiline
            required={false}
            defaultValue={v.body}
            hint="מוצג רק לתלמידים שהשיעור פתוח להם. שורה ריקה מתחילה פסקה חדשה."
          />
          {/* The address is set automatically (lesson-1, lesson-2…); rarely changed, so it stays folded away.
              Opens by itself when the address has an error, so the message is never hidden. */}
          <details open={Boolean(state.fieldErrors?.slug) || undefined} className="group">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-bold [&::-webkit-details-marker]:hidden">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 transition-transform group-open:-rotate-90">
                <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              הגדרות מתקדמות
            </summary>
            <div className="mt-3">
              <Field
                label="כתובת השיעור"
                name="slug"
                dir="ltr"
                defaultValue={v.slug}
                error={state.fieldErrors?.slug}
                hint={
                  lesson.status === "published"
                    ? "השיעור מפורסם: שינוי הכתובת ישבור קישורים ששותפו."
                    : "נקבעת אוטומטית, ואין צורך לשנות אותה. אותיות באנגלית, ספרות ומקפים."
                }
              />
              <p className="mt-2 text-sm text-muted">
                הכתובת המלאה: <Ltr>/learn/{courseSlug}/{v.slug}</Ltr>
              </p>
            </div>
          </details>
        </fieldset>
        <SubmitButton>שמירת פרטי השיעור</SubmitButton>
      </form>
    </>
  );
}
