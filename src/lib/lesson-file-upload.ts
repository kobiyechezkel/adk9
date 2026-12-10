/**
 * Upload rules for lesson files and article covers, shared by the client and the server actions
 * (same pattern as checkVideoFile in video-upload.ts). The buckets enforce the same limits again.
 * Plain module: no server-only, no "use server".
 */

export type UploadCheck = { ok: true; contentType: string; extension: string } | { ok: false; message: string };

type Rule = { types: Record<string, string>; maxBytes: number; typeMessage: string; sizeMessage: string };

// Extension → MIME type. Must match allowed_mime_types of the buckets in the catalog migration.
export const LESSON_FILE_RULE: Rule = {
  types: {
    pdf: "application/pdf",
    ppt: "application/vnd.ms-powerpoint",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  },
  maxBytes: 20 * 1024 ** 2,
  typeMessage: "אפשר להעלות רק קובץ PDF, PPT או PPTX.",
  sizeMessage: "הקובץ גדול מ־20MB.",
};

export const COVER_RULE: Rule = {
  types: { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" },
  maxBytes: 5 * 1024 ** 2,
  typeMessage: "אפשר להעלות רק תמונה בפורמט JPEG, PNG או WebP.",
  sizeMessage: "התמונה גדולה מ־5MB.",
};

export const MAX_LESSON_FILES = 2;

/**
 * Returns the content type to send with the upload, taken from the extension. Phone pickers may give
 * an empty or generic type (application/octet-stream), which the bucket would reject, and the
 * extension is needed anyway because it becomes part of the storage path.
 * storage-js ignores the contentType option for File/Blob bodies and sends the body's own type, so
 * the client re-wraps the file first: new File([file], file.name, { type: contentType }).
 */
export function checkUpload(rule: Rule, { name, size }: { name: string; size: number }): UploadCheck {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  const contentType = Object.hasOwn(rule.types, ext) ? rule.types[ext] : undefined;
  if (!contentType) return { ok: false, message: rule.typeMessage };
  if (!Number.isFinite(size) || size <= 0) return { ok: false, message: "הקובץ ריק." };
  if (size > rule.maxBytes) return { ok: false, message: rule.sizeMessage };
  return { ok: true, contentType, extension: ext };
}
