"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { buttonClasses } from "@/components/ui/button-link";
import { checkUpload, LESSON_FILE_RULE, MAX_LESSON_FILES } from "@/lib/lesson-file-upload";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { lessonFileUrl, prepareLessonFile, recordLessonFile, removeLessonFile } from "./lesson-actions";

export type LessonFile = { id: string; file_name: string; mime_type: string; size_bytes: number };

// A request that never got an answer (offline, server down) shows a message instead of an error page.
const NO_CONNECTION = { ok: false as const, message: "אין חיבור כרגע. כדאי לבדוק את החיבור ולנסות שוב." };

const KIND: Record<string, string> = {
  "application/pdf": "PDF",
  "application/vnd.ms-powerpoint": "PPT",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPTX",
};

function size(bytes: number) {
  return bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

/**
 * Up to two lesson files (design §5 "Uploads"): the server signs the path, the browser sends the bytes
 * straight to Storage, then the server records the row. Remove confirms inline.
 */
export function FilesPanel({ lessonId, files }: { lessonId: string; files: LessonFile[] }) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  const confirmPanel = useRef<HTMLDivElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  // After a remove the row is gone; once the refreshed list arrives, the upload button (shown again below two files) takes focus.
  const focusUpload = useRef(false);
  useEffect(() => {
    if (!focusUpload.current) return;
    focusUpload.current = false;
    uploadButton.current?.focus();
  }, [files.length]);

  // Focus the question, not the destructive button: a stray Enter must not delete the file.
  useEffect(() => {
    if (confirming) confirmPanel.current?.focus();
  }, [confirming]);

  function closeConfirm(id: string) {
    setConfirming(null);
    // The "הסרה" button comes back on the next render; return focus to it then.
    requestAnimationFrame(() => removeButtons.current.get(id)?.focus());
  }

  async function upload(file: File) {
    setError(null);
    const check = checkUpload(LESSON_FILE_RULE, file);
    if (!check.ok) return setError(check.message);
    setUploading(true);
    try {
      const signed = await prepareLessonFile(lessonId, { name: file.name, size: file.size });
      if (!signed.ok) return setError(signed.message);
      // storage-js sends the body's own type, and phone pickers may leave it empty: re-wrap with the checked type.
      const body = new File([file], file.name, { type: signed.contentType });
      const { error: sendError } = await createSupabaseBrowserClient()
        .storage.from("lesson-files")
        .uploadToSignedUrl(signed.path, signed.token, body);
      if (sendError) return setError("ההעלאה נכשלה. כדאי לבדוק את החיבור ולנסות שוב.");
      const recorded = await recordLessonFile(lessonId, signed.path, file.name);
      if (!recorded.ok) setError(recorded.message);
    } catch {
      setError("ההעלאה נכשלה. כדאי לבדוק את החיבור ולנסות שוב.");
    } finally {
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  function open(id: string) {
    setError(null);
    startTransition(async () => {
      const r = await lessonFileUrl(id).catch(() => NO_CONNECTION);
      if (r.ok) window.location.assign(r.url);
      else setError(r.message);
    });
  }

  function remove(id: string) {
    setError(null);
    startTransition(async () => {
      const r = await removeLessonFile(id).catch(() => NO_CONNECTION);
      if (r.ok) {
        setConfirming(null);
        focusUpload.current = true;
      } else setError(r.message);
    });
  }

  return (
    <section aria-labelledby="files-title" className="mt-14">
      <h2 id="files-title" className="font-display text-[2.75rem] leading-[0.92]">
        קבצים לשיעור
      </h2>
      {/* A paper-section box, like the video panel below it, so the two panels read as one stack. */}
      <div className="mt-4 border-2 border-foreground p-5 sm:p-6">
        <p className="leading-relaxed text-muted">
          עד {MAX_LESSON_FILES} קבצים: PDF, PPT או PPTX, עד 20MB כל אחד. מוצגים רק לתלמידים שהשיעור פתוח להם.
        </p>

        {files.length > 0 && (
          <ul className="mt-4 border-b-2 border-foreground">
            {files.map((f, i) => (
              <li key={f.id} className={`py-3.5 ${i === 0 ? "border-t-2 border-foreground" : "border-t border-line"}`}>
                <p className="font-bold break-words">
                  <bdi>{f.file_name}</bdi>
                </p>
                <p className="text-sm text-muted tabular-nums">
                  {KIND[f.mime_type] ?? "קובץ"} · <span dir="ltr">{size(f.size_bytes)}</span>
                </p>
                {confirming === f.id ? (
                  <div
                    role="group"
                    aria-label={`הסרת ${f.file_name}`}
                    ref={confirmPanel}
                    tabIndex={-1}
                    onKeyDown={(e) => e.key === "Escape" && closeConfirm(f.id)}
                    className="mt-3 border-2 border-brand p-3"
                  >
                    <p className="font-semibold">להסיר את הקובץ מהשיעור? אי אפשר לבטל את זה.</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => remove(f.id)}
                        className={buttonClasses("primary", "sm", "disabled:opacity-60")}
                      >
                        {busy ? "רגע…" : "להסיר"}
                      </button>
                      <button type="button" onClick={() => closeConfirm(f.id)} className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-[0.2em]">
                        ביטול
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 flex gap-x-5">
                    <button type="button" disabled={busy} onClick={() => open(f.id)} className="inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em] disabled:opacity-60">
                      פתיחה
                    </button>
                    <button
                      type="button"
                      ref={(el) => {
                        if (el) removeButtons.current.set(f.id, el);
                        else removeButtons.current.delete(f.id);
                      }}
                      onClick={() => setConfirming(f.id)} className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-[0.2em]">
                      הסרה
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p role="alert" className="mt-4 border-2 border-brand p-3 font-bold text-brand">
            {error}
          </p>
        )}
        <p role="status" className="sr-only">
          {uploading ? "מעלה את הקובץ" : ""}
        </p>

        {files.length < MAX_LESSON_FILES && (
          <div className="mt-5">
            <button
              type="button"
              ref={uploadButton}
              aria-disabled={uploading || undefined}
              onClick={() => !uploading && input.current?.click()}
              className={buttonClasses("secondary", "md", "aria-disabled:cursor-wait aria-disabled:opacity-70")}
            >
              {uploading ? "מעלה…" : "העלאת קובץ"}
            </button>
            <input
              ref={input}
              type="file"
              accept=".pdf,.ppt,.pptx"
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
}
