import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";
import { LessonPlayer } from "./lesson-player";

// jsdom has no Fullscreen API, and the player hides the button where full screen isn't supported.
beforeAll(() => {
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
  HTMLElement.prototype.requestFullscreen = async () => {};
  document.exitFullscreen = async () => {};
});

describe("LessonPlayer", () => {
  it("labels its controls in Hebrew and names the player after the lesson", async () => {
    render(<LessonPlayer src="https://stream.example/test.m3u8" title="הליכה ברצועה" />);
    expect((await screen.findAllByRole("button", { name: "הפעלה" })).length).toBeGreaterThan(0);
    expect(await screen.findByRole("button", { name: "הפעלת מסך מלא" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "נגן: הליכה ברצועה" })).toBeTruthy();
  });
});
