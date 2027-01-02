import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const pickTrialLesson = vi.fn(async () => ({ ok: true as const }));
vi.mock("./actions", () => ({ pickTrialLesson }));
const { LessonPick } = await import("./lesson-pick");

beforeEach(() => {
  vi.useFakeTimers();
  pickTrialLesson.mockClear();
  render(<LessonPick lessonId="l1" title="Lesson" href="/learn/c/l" open={false} />);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const press = () => act(async () => void fireEvent.click(screen.getByRole("button")));

it("a double click or a held key only asks for confirmation, it never picks", async () => {
  await press();
  for (let i = 0; i < 40; i++) {
    vi.advanceTimersByTime(30);
    await press();
  }
  expect(pickTrialLesson).not.toHaveBeenCalled();
  expect(screen.getByRole("button").textContent).toBe("ללחוץ שוב לאישור");
});

it("a separate second press picks the lesson", async () => {
  await press();
  vi.advanceTimersByTime(700);
  await press();
  expect(pickTrialLesson).toHaveBeenCalledExactlyOnceWith("l1");
});
