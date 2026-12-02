/**
 * The upload rule shared by the client panel and the server action (design step 4b).
 * Plain module: no server-only, no "use server". The server can only check what the client declares;
 * the bytes go straight to Mux.
 */

// shortcut: 2 GB is the phone-test target; raise it only after the phone upload test passes (decision #22).
export const MAX_VIDEO_BYTES = 2 * 1024 ** 3;
export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime"] as const;

const EXTENSION_TYPES: Record<string, (typeof ALLOWED_VIDEO_TYPES)[number]> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
};

export type VideoFileCheck = { ok: true } | { ok: false; message: string };

export function checkVideoFile({ name, size, type }: { name: string; size: number; type: string }): VideoFileCheck {
  // Some pickers give an empty or generic type (application/octet-stream); fall back to the extension.
  const effectiveType = (ALLOWED_VIDEO_TYPES as readonly string[]).includes(type)
    ? type
    : (EXTENSION_TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "");
  if (!(ALLOWED_VIDEO_TYPES as readonly string[]).includes(effectiveType)) {
    return { ok: false, message: "אפשר להעלות רק קובץ MP4 או MOV." };
  }
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, message: "הקובץ ריק." };
  }
  if (size > MAX_VIDEO_BYTES) {
    return { ok: false, message: "הקובץ גדול מ־2GB." };
  }
  return { ok: true };
}
