// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { mergeAccess } = await import("./learn");

describe("mergeAccess", () => {
  it("keeps the latest end per course, lets no end win, and skips rows without a course", () => {
    const access = mergeAccess([
      { course_id: "a", ends_at: "2027-01-01T00:00:00+00:00" },
      { course_id: "a", ends_at: "2028-01-01T00:00:00+00:00" },
      { course_id: "a", ends_at: "2027-06-01T00:00:00+00:00" },
      { course_id: "b", ends_at: "2027-01-01T00:00:00+00:00" },
      { course_id: "b", ends_at: null },
      { course_id: "b", ends_at: "2029-01-01T00:00:00+00:00" },
      { course_id: null, ends_at: null },
    ]);
    expect([...access]).toEqual([
      ["a", "2028-01-01T00:00:00+00:00"],
      ["b", null],
    ]);
  });
});
