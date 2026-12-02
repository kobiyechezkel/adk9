import { describe, expect, it } from "vitest";
import { checkVideoFile, MAX_VIDEO_BYTES } from "./video-upload";

describe("checkVideoFile", () => {
  it("accepts MP4 and MOV", () => {
    expect(checkVideoFile({ name: "a.mp4", size: 1000, type: "video/mp4" })).toEqual({ ok: true });
    expect(checkVideoFile({ name: "a.mov", size: 1000, type: "video/quicktime" })).toEqual({ ok: true });
  });

  it("falls back to the extension when the picker gives an empty type", () => {
    expect(checkVideoFile({ name: "IMG_0001.MOV", size: 1000, type: "" })).toEqual({ ok: true });
  });

  it("falls back to the extension when the picker gives a generic type", () => {
    expect(checkVideoFile({ name: "lesson.mp4", size: 1000, type: "application/octet-stream" })).toEqual({ ok: true });
    expect(checkVideoFile({ name: "notes.pdf", size: 1000, type: "application/octet-stream" }).ok).toBe(false);
  });

  it("rejects another type", () => {
    expect(checkVideoFile({ name: "a.avi", size: 1000, type: "video/x-msvideo" }).ok).toBe(false);
    expect(checkVideoFile({ name: "notes.pdf", size: 1000, type: "" }).ok).toBe(false);
  });

  it("rejects an empty file", () => {
    expect(checkVideoFile({ name: "a.mp4", size: 0, type: "video/mp4" }).ok).toBe(false);
  });

  it("accepts exactly the limit and rejects one byte over", () => {
    expect(checkVideoFile({ name: "a.mp4", size: MAX_VIDEO_BYTES, type: "video/mp4" })).toEqual({ ok: true });
    expect(checkVideoFile({ name: "a.mp4", size: MAX_VIDEO_BYTES + 1, type: "video/mp4" }).ok).toBe(false);
  });
});
