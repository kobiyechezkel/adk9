// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh, updateTag: vi.fn() }));
vi.mock("@/lib/admin-content", () => ({ logError: vi.fn() }));
const rpc = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ rpc }) }));
const { pickTrialLesson } = await import("./actions");

const LESSON = "3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b";

describe("pickTrialLesson", () => {
  beforeEach(() => {
    rpc.mockReset();
    refresh.mockReset();
  });

  it("picks through the user's own session and refreshes the page", async () => {
    rpc.mockResolvedValue({ data: 1, error: null });
    expect(await pickTrialLesson(LESSON)).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith("pick_trial_lesson", { p_lesson_id: LESSON });
    expect(refresh).toHaveBeenCalled();
  });

  it("never reaches the database with a malformed id", async () => {
    expect((await pickTrialLesson("x")).ok).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["trial_limit_reached", "5 שיעורים"],
    ["trial_already_open", "כבר פתוח"],
    ["trial_lesson_unavailable", "לא זמין"],
    ["connection reset", "נסו שוב"],
  ])("explains %s", async (message, text) => {
    rpc.mockResolvedValue({ data: null, error: { message } });
    expect(await pickTrialLesson(LESSON)).toEqual({ ok: false, message: expect.stringContaining(text) });
  });
});
