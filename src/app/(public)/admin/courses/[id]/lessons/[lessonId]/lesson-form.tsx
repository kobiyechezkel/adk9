"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import type { ContentStatus } from "@/lib/content";
import { StatusStrip } from "../../../status-strip";
import { setLessonStatus, updateLesson } from "./lesson-actions";

export type LessonFields = { id: string; title: string; slug: string; body: string; status: ContentStatus };

/** Status strip and lesson form, sharing the "unsaved changes" flag (as the course editor does). */
export function LessonEditor({
  lesson,
  videoProcessing,
  hasVideo,
  courseLive,
}: {
  lesson: LessonFields;
  videoProcessing: boolean;
  hasVideo: boolean;
  courseLive: boolean;
}) {
  const [state, formAction] = useActionState(updateLesson.bind(null, lesson.id), { ok: false });
  const formRef = useFocusFirstInvalid(state);
  const [dirty, setDirty] = useState(false);
  // A successful save clears the flag; checked on each new action result, during render (no effect).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (state.ok) setDirty(false);
  }

  const v = state.values ?? lesson;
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
        <Field label="כותרת" name="title" defaultValue={v.title} error={state.fieldErrors?.title} maxLength={120} />
        <Field
          label="כתובת באתר"
          name="slug"
          dir="ltr"
          defaultValue={v.slug}
          error={state.fieldErrors?.slug}
          hint={
            lesson.status === "published"
              ? "השיעור מפורסם: שינוי הכתובת ישבור קישורים ששותפו."
              : "אותיות באנגלית, ספרות ומקפים, למשל first-walk"
          }
        />
        <Field
          label="טקסט השיעור"
          name="body"
          multiline
          required={false}
          defaultValue={v.body}
          hint="מוצג רק לתלמידים שהשיעור פתוח להם. שורה ריקה מתחילה פסקה חדשה."
        />
        <SubmitButton>שמירה</SubmitButton>
      </form>
    </>
  );
}
