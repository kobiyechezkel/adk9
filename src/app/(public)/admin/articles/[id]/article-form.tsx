"use client";

import { useActionState, useState } from "react";
import { ArrowLink } from "@/components/ui/arrow-link";
import { Field, FormMessage, SubmitButton, useFocusFirstInvalid } from "@/components/auth/form-parts";
import { SUMMARY_MAX, type ContentStatus } from "@/lib/content";
import { StatusStrip } from "../../courses/status-strip";
import { setArticleStatus, updateArticle } from "../actions";
import { CoverUpload } from "./cover-upload";

export type ArticleFields = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  cover_path: string;
  cover_alt: string;
  status: ContentStatus;
};

/** The status strip and the form share one "unsaved changes" flag, so a status change never skips a save. */
export function ArticleEditor({ article }: { article: ArticleFields }) {
  const [state, formAction, pending] = useActionState(updateArticle.bind(null, article.id), { ok: false });
  const formRef = useFocusFirstInvalid(state);
  const [dirty, setDirty] = useState(false);
  const v = state.values ?? article;
  const [summaryLength, setSummaryLength] = useState(v.summary.length);
  // Each action result re-seeds the cover panel from what the server echoed (a refused cover goes back to the saved one).
  const [round, setRound] = useState(0);
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    setRound(round + 1);
    if (state.ok) setDirty(false);
  }
  // A save while a cover uploads would remount the cover panel and lose the new cover: hold it until the upload ends.
  const [uploading, setUploading] = useState(false);
  const [heldSave, setHeldSave] = useState(false);
  if (heldSave && !uploading) setHeldSave(false);

  return (
    <>
      <StatusStrip
        status={article.status}
        noun="המאמר"
        setStatus={(to) => setArticleStatus(article.id, to)}
        dirty={dirty}
        publishBlocked={article.body.trim() ? null : "כדי לפרסם צריך לכתוב את המאמר ולשמור."}
        archivedLine="המאמר הוסר מהאתר. אפשר לשחזר אותו כטיוטה."
      >
        <ArrowLink href={`/admin/articles/${article.id}/preview`}>תצוגה מקדימה</ArrowLink>
      </StatusStrip>

      <form
        ref={formRef}
        action={formAction}
        noValidate
        onInput={(e) => {
          setDirty(true);
          const target = e.target as HTMLInputElement;
          if (target.name === "summary") setSummaryLength(target.value.length);
        }}
        onSubmit={(e) => {
          if (!uploading) return;
          e.preventDefault(); // covers the button and Enter in a field alike
          setHeldSave(true);
        }}
        aria-labelledby="article-form-title"
        className="mt-10 space-y-6"
      >
        <h2 id="article-form-title" className="font-display text-[2.75rem] leading-[0.92]">
          פרטי המאמר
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
              article.status === "published"
                ? "המאמר מפורסם: שינוי הכתובת ישבור קישורים ששותפו."
                : "אותיות באנגלית, ספרות ומקפים, למשל teach-sit"
            }
          />
          <div>
            <Field
              label="תקציר"
              name="summary"
              multiline
              rows={3}
              required={false}
              defaultValue={v.summary}
              error={state.fieldErrors?.summary}
              maxLength={SUMMARY_MAX}
              hint="לא חובה. מופיע ברשימת המאמרים ובתצוגה של קישור ששותף. בלי תקציר תוצג תחילת המאמר."
            />
            <p className={`mt-1 text-sm tabular-nums ${summaryLength >= SUMMARY_MAX ? "font-bold text-foreground" : "text-muted"}`}>
              {summaryLength} מתוך {SUMMARY_MAX} תווים
            </p>
          </div>
          <CoverUpload
            key={round}
            articleId={article.id}
            savedPath={article.cover_path}
            path={v.cover_path}
            alt={v.cover_alt}
            altError={state.fieldErrors?.cover_alt}
            onChange={() => setDirty(true)}
            onUploading={setUploading}
          />
          <Field
            label="המאמר"
            name="body"
            multiline
            rows={18}
            required={false}
            defaultValue={v.body}
            error={state.fieldErrors?.body}
            hint="שורה ריקה מתחילה פסקה חדשה."
          />
        </fieldset>
        {heldSave && (
          <p role="status" className="font-semibold">
            התמונה עוד עולה. אפשר לשמור ברגע שההעלאה תסתיים.
          </p>
        )}
        <SubmitButton>שמירת המאמר</SubmitButton>
      </form>
    </>
  );
}
