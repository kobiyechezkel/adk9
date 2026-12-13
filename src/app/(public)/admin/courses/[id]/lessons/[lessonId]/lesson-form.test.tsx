import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("./lesson-actions", () => ({ updateLesson: vi.fn(), setLessonStatus: vi.fn() }));
vi.mock("next/link", () => ({ default: (p: { children: unknown }) => p.children }));

const { LessonEditor } = await import("./lesson-form");

afterEach(cleanup);

const LESSON = { id: "11111111-1111-4111-8111-111111111111", title: "ישיבה", slug: "sit", body: "טקסט", status: "draft" as const };
const props = { videoProcessing: false, hasVideo: true, courseLive: false, courseSlug: "puppy-training" };

it("keeps the text's loaded version when a page refresh brings a newer one", () => {
  // A refresh (a file removed, a video finishing) re-renders with newer props but keeps the typed text,
  // so the form must keep submitting the version that text came from.
  const { container, rerender } = render(<LessonEditor lesson={{ ...LESSON, bodyVersion: "v1" }} {...props} />);
  rerender(<LessonEditor lesson={{ ...LESSON, bodyVersion: "v2" }} {...props} />);
  expect(container.querySelector<HTMLInputElement>('input[name="bodyVersion"]')?.value).toBe("v1");
});
