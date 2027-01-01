// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const redirect = vi.fn((url: string) => {
  throw new Error(`REDIRECT ${url}`);
});
vi.mock("next/navigation", () => ({ redirect }));

let requestHeaders = new Headers({ host: "deploy-preview-12--adk9.netlify.app", "x-forwarded-proto": "https" });
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));

const rpc = vi.fn();
const getUser = vi.fn();
const tables: Record<string, unknown> = {};
const from = vi.fn((table: string) => {
  const result = tables[table];
  const chain = { select: () => chain, eq: () => chain, single: async () => result, maybeSingle: async () => result };
  return chain;
});
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: async () => ({ auth: { getUser }, rpc, from }) }));

const courseWithLessons = vi.fn();
const openOrder = vi.fn();
vi.mock("@/lib/learn", () => ({ courseWithLessons, openOrder }));

const createLowProfile = vi.fn();
let live = true;
vi.mock("@/lib/cardcom", () => ({ createLowProfile, currentTerminal: () => 1000, paymentsOpenToAll: () => live }));

const confirmPayment = vi.fn();
vi.mock("@/lib/payments", () => ({ confirmPayment }));

const logError = vi.fn();
vi.mock("@/lib/admin-content", () => ({ logError }));

const { startCheckout } = await import("./actions");

const ORDER_ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const COURSE = { id: "c0000000-0000-4000-8000-000000000001", slug: "puppy-training", title: "אילוף גורים", lessons: [] };
const PAGE = { lowProfileId: "AA-BB-CC", url: "https://secure.cardcom.solutions/p/x" };

function run() {
  return startCheckout("puppy-training");
}

function rpcAnswers(created: { data?: unknown; error?: { message: string } | null }) {
  rpc.mockImplementation(async (name: string) =>
    name === "create_order" ? { data: created.data ?? null, error: created.error ?? null } : { data: null, error: null },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  requestHeaders = new Headers({ host: "deploy-preview-12--adk9.netlify.app", "x-forwarded-proto": "https" });
  getUser.mockResolvedValue({ data: { user: { id: "u1", email: "dana@example.com" } } });
  courseWithLessons.mockResolvedValue(COURSE);
  tables.orders = { data: { amount_agorot: 9700, course_title: "אילוף גורים" }, error: null };
  tables.profiles = { data: { full_name: "דנה כהן", role: "student" }, error: null };
  openOrder.mockResolvedValue(null);
  confirmPayment.mockResolvedValue("unfinished");
  live = true;
  createLowProfile.mockResolvedValue(PAGE);
});

describe("startCheckout", () => {
  it("creates the order on this terminal, opens Cardcom with the order's price and redirects there", async () => {
    rpcAnswers({ data: [{ id: ORDER_ID, page_url: null }] });
    expect(startCheckout).toHaveLength(1); // no form data parameter: the price can only come from create_order
    await expect(run()).rejects.toThrow(`REDIRECT ${PAGE.url}`);
    expect(rpc).toHaveBeenCalledWith("create_order", { p_course_id: COURSE.id, p_terminal: 1000 });
    expect(createLowProfile).toHaveBeenCalledWith(
      expect.objectContaining({ orderId: ORDER_ID, amountAgorot: 9700, buyer: { name: "דנה כהן", email: "dana@example.com" } }),
    );
    expect(rpc).toHaveBeenCalledWith("set_order_low_profile", { p_order_id: ORDER_ID, p_low_profile_id: PAGE.lowProfileId, p_page_url: PAGE.url });
  });

  it("builds the three URLs from the request's own host", async () => {
    rpcAnswers({ data: [{ id: ORDER_ID, page_url: null }] });
    await run().catch(() => {});
    const { urls } = createLowProfile.mock.calls[0][0];
    const origin = "https://deploy-preview-12--adk9.netlify.app";
    expect(urls).toEqual({
      success: `${origin}/checkout/result?order=${ORDER_ID}`,
      failed: `${origin}/checkout/result?order=${ORDER_ID}`,
      webhook: `${origin}/api/webhooks/cardcom?order=${ORDER_ID}`,
    });
  });

  it("uses the email as the document name when the profile has no name", async () => {
    tables.profiles = { data: { full_name: "  " }, error: null };
    rpcAnswers({ data: [{ id: ORDER_ID, page_url: null }] });
    await run().catch(() => {});
    expect(createLowProfile.mock.calls[0][0].buyer).toEqual({ name: "dana@example.com", email: "dana@example.com" });
  });

  it("reuses an order whose page already exists, without calling Cardcom", async () => {
    rpcAnswers({ data: [{ id: ORDER_ID, page_url: PAGE.url }] });
    await expect(run()).rejects.toThrow(`REDIRECT ${PAGE.url}`);
    expect(createLowProfile).not.toHaveBeenCalled();
  });

  it("tells a buyer who already has access, and marks it so the form shows the course link", async () => {
    rpcAnswers({ error: { message: "order_already_has_access" } });
    await expect(run()).resolves.toEqual({ error: "כבר יש לך גישה לקורס הזה.", hasAccess: true });
  });

  it("says the course can't be bought for an unavailable course", async () => {
    rpcAnswers({ error: { message: "order_course_unavailable" } });
    await expect(run()).resolves.toEqual({ error: "הקורס לא זמין לרכישה כרגע." });
    courseWithLessons.mockResolvedValue(null);
    await expect(run()).resolves.toEqual({ error: "הקורס לא זמין לרכישה כרגע." });
  });

  it("returns an error and never redirects when Cardcom fails", async () => {
    rpcAnswers({ data: [{ id: ORDER_ID, page_url: null }] });
    createLowProfile.mockRejectedValue(new Error("Cardcom /LowProfile/Create returned ResponseCode 5033: x"));
    await expect(run()).resolves.toEqual({ error: "לא הצלחנו לפתוח את דף התשלום. נסו שוב בעוד רגע." });
    expect(redirect).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalledWith("checkout", ORDER_ID, expect.any(Error));
  });

  it("outside Live, refuses a student before any order, and lets an admin through", async () => {
    live = false;
    rpcAnswers({ data: [{ id: ORDER_ID, page_url: PAGE.url }] });
    await expect(run()).resolves.toEqual({ error: "באתר הזה התשלום פתוח רק לבדיקות של מנהל האתר." });
    expect(rpc).not.toHaveBeenCalled();
    expect(createLowProfile).not.toHaveBeenCalled();

    tables.profiles = { data: { full_name: "קובי", role: "admin" }, error: null };
    await expect(run()).rejects.toThrow(`REDIRECT ${PAGE.url}`);
  });

  it("refuses a second purchase while a payment for the course is under review", async () => {
    openOrder.mockResolvedValue({ id: ORDER_ID, review: true });
    rpcAnswers({ data: [{ id: "new-order", page_url: null }] });
    await expect(run()).resolves.toEqual({ error: "התשלום שלך על הקורס התקבל ונמצא בבדיקה. אין צורך לשלם שוב." });
    expect(openOrder).toHaveBeenCalledWith("u1", COURSE.id);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("still lets a buyer with a recent unconfirmed page pay (they may have left without paying)", async () => {
    openOrder.mockResolvedValue({ id: ORDER_ID, review: false });
    rpcAnswers({ data: [{ id: ORDER_ID, page_url: PAGE.url }] });
    await expect(run()).rejects.toThrow(`REDIRECT ${PAGE.url}`);
    expect(confirmPayment).toHaveBeenCalledWith(ORDER_ID);
  });

  it("sends a buyer whose earlier page turns out paid to that order's result page, with no new order", async () => {
    openOrder.mockResolvedValue({ id: ORDER_ID, review: false });
    confirmPayment.mockResolvedValue("paid");
    await expect(run()).rejects.toThrow(`REDIRECT /checkout/result?order=${ORDER_ID}`);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("shows the review message when the earlier payment can't be applied, and errors if Cardcom can't be asked", async () => {
    openOrder.mockResolvedValue({ id: ORDER_ID, review: false });
    confirmPayment.mockResolvedValue("mismatch");
    expect(await run()).toEqual({ error: expect.stringContaining("בבדיקה") });
    confirmPayment.mockRejectedValue(new Error("timeout"));
    expect((await run()).error).toMatch(/לא הצלחנו/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sends a second tab to the page the first tab saved, not to its own new page", async () => {
    const SAVED = "https://secure.cardcom.solutions/p/first-tab";
    rpc.mockImplementation(async (name: string) =>
      name === "create_order"
        ? { data: [{ id: ORDER_ID, page_url: null }], error: null }
        : { data: null, error: { message: "order_not_settable" } },
    );
    tables.orders = { data: { amount_agorot: 9700, course_title: "אילוף גורים", cardcom_page_url: SAVED }, error: null };
    await expect(run()).rejects.toThrow(`REDIRECT ${SAVED}`);
  });

  it("fails cleanly when the page can't be saved for another reason", async () => {
    rpc.mockImplementation(async (name: string) =>
      name === "create_order"
        ? { data: [{ id: ORDER_ID, page_url: null }], error: null }
        : { data: null, error: { message: "order_bad_page_url" } },
    );
    expect((await run()).error).toMatch(/לא הצלחנו/);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("sends a signed-out buyer to login and back", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    await expect(run()).rejects.toThrow("REDIRECT /login?next=%2Fcheckout%2Fpuppy-training");
    expect(rpc).not.toHaveBeenCalled();
  });
});
