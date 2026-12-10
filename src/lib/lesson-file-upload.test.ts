import { describe, expect, it } from "vitest";
import { checkUpload, COVER_RULE, LESSON_FILE_RULE } from "./lesson-file-upload";

const MB = 1024 ** 2;

describe("checkUpload: lesson files", () => {
  it("accepts PDF, PPT and PPTX and returns the type to upload with", () => {
    expect(checkUpload(LESSON_FILE_RULE, { name: "notes.pdf", size: 1000 })).toEqual({
      ok: true,
      contentType: "application/pdf",
      extension: "pdf",
    });
    expect(checkUpload(LESSON_FILE_RULE, { name: "Slides.PPTX", size: 1000 })).toMatchObject({
      ok: true,
      extension: "pptx",
      contentType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    });
    expect(checkUpload(LESSON_FILE_RULE, { name: "old.ppt", size: 1000 }).ok).toBe(true);
  });

  it("rejects other types, a missing extension and inherited object keys", () => {
    for (const name of ["a.docx", "a.mp4", "pdf", "a.", "a.constructor", "a.toString"]) {
      expect(checkUpload(LESSON_FILE_RULE, { name, size: 1000 }).ok).toBe(false);
    }
  });

  it("rejects an empty file", () => {
    expect(checkUpload(LESSON_FILE_RULE, { name: "a.pdf", size: 0 }).ok).toBe(false);
  });

  it("accepts exactly 20 MB and rejects one byte over", () => {
    expect(checkUpload(LESSON_FILE_RULE, { name: "a.pdf", size: 20 * MB }).ok).toBe(true);
    expect(checkUpload(LESSON_FILE_RULE, { name: "a.pdf", size: 20 * MB + 1 })).toEqual({
      ok: false,
      message: "הקובץ גדול מ־20MB.",
    });
  });
});

describe("checkUpload: covers", () => {
  it("accepts JPEG, PNG and WebP", () => {
    expect(checkUpload(COVER_RULE, { name: "IMG_1.JPG", size: 1000 })).toMatchObject({ ok: true, contentType: "image/jpeg" });
    expect(checkUpload(COVER_RULE, { name: "a.png", size: 1000 }).ok).toBe(true);
    expect(checkUpload(COVER_RULE, { name: "a.webp", size: 1000 }).ok).toBe(true);
  });

  it("rejects HEIC and GIF", () => {
    expect(checkUpload(COVER_RULE, { name: "a.heic", size: 1000 }).ok).toBe(false);
    expect(checkUpload(COVER_RULE, { name: "a.gif", size: 1000 }).ok).toBe(false);
  });

  it("accepts exactly 5 MB and rejects one byte over", () => {
    expect(checkUpload(COVER_RULE, { name: "a.png", size: 5 * MB }).ok).toBe(true);
    expect(checkUpload(COVER_RULE, { name: "a.png", size: 5 * MB + 1 }).ok).toBe(false);
  });
});
