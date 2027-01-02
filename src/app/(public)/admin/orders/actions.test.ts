// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rpc = vi.fn();
const createSupabaseAdminClient = vi.fn(() => ({ rpc }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient }));

const getCurrentUser = vi.fn();
vi.mock("@/lib/auth/session", () => ({ getCurrentUser }));

const confirmPayment = vi.fn();
vi.mock("@/lib/payments", () => ({ confirmPayment }));

const refresh = vi.fn();
vi.mock("next/cache", () => ({ refresh }));

const { markRefunded, checkWithCardcom, markHandled } = await import("./actions");
const { inStuckWindow, ageLabel, pageNumber } = await import("./orders");

const ORDER = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

beforeEach(() => {
  vi.clearAllMocks();
  getCurrentUser.mockResolvedValue({ id: "admin-1", role: "admin" });
  rpc.mockResolvedValue({ data: null, error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("admin check", () => {
  it("refuses a student or a guest before any database or Cardcom call", async () => {
    for (const user of [{ id: "u", role: "student" }, null]) {
      getCurrentUser.mockResolvedValue(user);
      for (const action of [markRefunded, checkWithCardcom, markHandled]) {
        expect(await action(ORDER)).toEqual({ ok: false, message: "אין הרשאה" });
      }
    }
    expect(createSupabaseAdminClient).not.toHaveBeenCalled();
    expect(confirmPayment).not.toHaveBeenCalled();
  });

  it("refuses a malformed order id without a call", async () => {
    for (const action of [markRefunded, checkWithCardcom, markHandled]) {
      expect(await action("1; drop table")).toEqual({ ok: false, message: "ההזמנה לא נמצאה" });
    }
    expect(rpc).not.toHaveBeenCalled();
    expect(confirmPayment).not.toHaveBeenCalled();
  });
});

describe("markRefunded", () => {
  it("passes only the order id and reports the closed access", async () => {
    rpc.mockResolvedValue({ data: "refunded", error: null });
    expect(await markRefunded(ORDER)).toEqual({ ok: true, message: "סומן כהוחזר, הגישה נסגרה." });
    expect(rpc).toHaveBeenCalledWith("mark_order_refunded", { p_order_id: ORDER });
    expect(refresh).toHaveBeenCalled();
  });

  it("says so when the order is not paid (a second click changes nothing)", async () => {
    rpc.mockResolvedValue({ data: "not_paid", error: null });
    expect(await markRefunded(ORDER)).toEqual({ ok: false, message: "ההזמנה לא במצב שולם." });
  });

  it("returns the save error when the database fails", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(await markRefunded(ORDER)).toMatchObject({ ok: false });
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("checkWithCardcom", () => {
  it.each([
    ["paid", { ok: true, message: "התשלום אושר והגישה נפתחה." }],
    ["not_paid", { ok: true, message: "לפי Cardcom התשלום לא הושלם." }],
    ["unfinished", { ok: false, message: "אין עדיין תשובה סופית. נסו שוב בעוד דקה." }],
    ["in_review", { ok: false, message: "נדרשת בדיקה, ראו את הסיבות בשורה." }],
    ["mismatch", { ok: false, message: "נדרשת בדיקה, ראו את הסיבות בשורה." }],
    ["conflict", { ok: false, message: "נדרשת בדיקה, ראו את הסיבות בשורה." }],
    ["unknown_order", { ok: false, message: "ההזמנה לא נמצאה" }],
  ])("maps %s to its message", async (result, expected) => {
    confirmPayment.mockResolvedValue(result);
    expect(await checkWithCardcom(ORDER)).toEqual(expected);
    expect(confirmPayment).toHaveBeenCalledWith(ORDER);
  });

  it("says Cardcom is unavailable when the check throws", async () => {
    confirmPayment.mockRejectedValue(new Error("timeout"));
    expect(await checkWithCardcom(ORDER)).toEqual({ ok: false, message: "Cardcom לא זמינה כרגע. נסו שוב בעוד כמה דקות." });
  });
});

describe("markHandled", () => {
  it("clears the review flag with the order id only", async () => {
    expect(await markHandled(ORDER)).toEqual({ ok: true, message: "סומן כטופל." });
    expect(rpc).toHaveBeenCalledWith("clear_order_review", { p_order_id: ORDER });
  });
});

describe("helpers", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const MIN = 60_000;

  it("offers the Cardcom check only 30 minutes to 48 hours after the page was created", () => {
    expect(inStuckWindow(null, now)).toBe(false);
    expect(inStuckWindow(ago(29 * MIN), now)).toBe(false);
    expect(inStuckWindow(ago(30 * MIN), now)).toBe(true);
    expect(inStuckWindow(ago(48 * 60 * MIN), now)).toBe(true);
    expect(inStuckWindow(ago(30 * 24 * 60 * MIN), now)).toBe(true);
  });

  it("labels an order's age", () => {
    expect(ageLabel(ago(10 * 1000), now)).toBe("לפני 1 דק׳");
    expect(ageLabel(ago(5 * 60 * MIN), now)).toBe("לפני 5 שע׳");
    expect(ageLabel(ago(3 * 24 * 60 * MIN), now)).toBe("לפני 3 ימים");
  });

  it("reads ?page= as a whole number from 1", () => {
    expect(pageNumber(undefined)).toBe(1);
    expect(pageNumber("3")).toBe(3);
    expect(pageNumber(["2", "9"])).toBe(2);
    for (const bad of ["0", "-1", "1.5", "x"]) expect(pageNumber(bad)).toBe(1);
  });
});
