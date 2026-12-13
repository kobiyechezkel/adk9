"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { buttonClasses } from "@/components/ui/button-link";
import { Field } from "@/components/auth/form-parts";
import { coverUrl } from "@/lib/content";
import { checkUpload, COVER_RULE } from "@/lib/lesson-file-upload";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { prepareCoverUpload } from "../actions";

const FAILED = "ההעלאה נכשלה. כדאי לבדוק את החיבור ולנסות שוב.";

/**
 * The cover, inside the article form (design §5 "Uploads", cover variant): the server signs a path, the browser
 * sends the bytes straight to Storage, and the path goes into a hidden field. Saving the form makes it the cover
 * and removes the previous object; until then the saved cover is untouched. `onChange` marks the form unsaved,
 * since a hidden field fires no input event.
 */
export function CoverUpload({
  articleId,
  savedPath,
  path: initialPath,
  alt,
  altError,
  onChange,
  onUploading,
}: {
  articleId: string;
  /** The cover the article has now, as saved. */
  savedPath: string;
  /** The cover the form holds: the saved one, or the one echoed back by the last save. */
  path: string;
  alt: string;
  altError?: string;
  onChange: () => void;
  /** The form refuses to save while an upload runs: a save would remount this panel and lose the new cover. */
  onUploading: (uploading: boolean) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [path, setPath] = useState(initialPath);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = path ? coverUrl(path) : null;

  function choose(next: string) {
    setPath(next);
    onChange();
  }

  async function upload(file: File) {
    setError(null);
    const check = checkUpload(COVER_RULE, file);
    if (!check.ok) return setError(check.message);
    setUploading(true);
    onUploading(true);
    try {
      const signed = await prepareCoverUpload(articleId, { name: file.name, size: file.size });
      if (!signed.ok) return setError(signed.message);
      // storage-js sends the body's own type, and phone pickers may leave it empty: re-wrap with the checked type.
      const body = new File([file], file.name, { type: signed.contentType });
      const { error: sendError } = await createSupabaseBrowserClient()
        .storage.from("article-images")
        .uploadToSignedUrl(signed.path, signed.token, body);
      if (sendError) return setError(FAILED);
      choose(signed.path);
    } catch {
      setError(FAILED);
    } finally {
      setUploading(false);
      onUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  const pendingLine = path === savedPath ? null : path ? "התמונה החדשה תישמר כשתשמרו את המאמר." : "התמונה תוסר כשתשמרו את המאמר.";

  return (
    <fieldset className="min-w-0 border-2 border-foreground p-5 sm:p-6">
      <legend className="px-1 text-[1.0625rem] font-semibold">תמונה ראשית</legend>
      <input type="hidden" name="cover_path" value={path} />
      {/* The cover this editor loaded: the save is conditional on it still being the article's cover. */}
      <input type="hidden" name="cover_loaded" value={savedPath} />
      <p className="leading-relaxed text-muted">לא חובה. JPEG, PNG או WebP, עד 5MB. מופיעה בראש המאמר, ברשימת המאמרים ובתצוגה של קישור ששותף.</p>

      {path && (
        <div className="relative mt-4 aspect-[3/2] bg-surface">
          {url && <Image src={url} alt={alt || "התמונה הראשית"} fill sizes="(min-width: 40rem) 36rem, 100vw" className="object-cover" />}
        </div>
      )}
      {pendingLine && (
        <p role="status" className="mt-3 font-semibold">
          {pendingLine}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 border-2 border-brand p-3 font-bold text-brand">
          {error}
        </p>
      )}
      <p role="status" className="sr-only">
        {uploading ? "מעלה את התמונה" : ""}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button
          type="button"
          aria-disabled={uploading || undefined}
          onClick={() => !uploading && input.current?.click()}
          className={buttonClasses("secondary", "md", "aria-disabled:cursor-wait aria-disabled:opacity-70")}
        >
          {uploading ? "מעלה…" : path ? "החלפת התמונה" : "העלאת תמונה"}
        </button>
        {path && !uploading && (
          <button type="button" onClick={() => choose("")} className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-[0.2em]">
            הסרת התמונה
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </div>

      {path ? (
        <div className="mt-6">
          <Field
            label="מה רואים בתמונה"
            name="cover_alt"
            defaultValue={alt}
            error={altError}
            maxLength={200}
            hint="משפט קצר בשביל מי שלא רואה את התמונה, למשל: גור לברדור יושב ומחכה לפקודה."
          />
        </div>
      ) : (
        <input type="hidden" name="cover_alt" value="" />
      )}
    </fieldset>
  );
}
