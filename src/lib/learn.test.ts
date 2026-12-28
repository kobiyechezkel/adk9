// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { fakeSupabase } from "@/lib/test-utils/fake-supabase";

vi.mock("server-only", () => ({}));
const db = fakeSupabase();
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => db.client }));
const { activeAccess, mergeAccess } = await import("./learn");

describe("activeAccess", () => {
  it("asks for the user's own rows only, since an admin's session can read everyone's", async () => {
    db.queue("entitlements", { data: [] });
    await activeAccess("user-1");
    expect(db.calls[0].ops).toContainEqual(["eq", ["user_id", "user-1"]]);
  });
});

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
