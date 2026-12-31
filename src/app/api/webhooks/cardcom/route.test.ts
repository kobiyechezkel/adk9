// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const confirmPayment = vi.fn();
vi.mock("@/lib/payments", () => ({ confirmPayment }));

const { GET, POST } = await import("./route");

const ORDER_ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const URL_FOR = (order?: string) => `http://localhost/api/webhooks/cardcom${order === undefined ? "" : `?order=${order}`}`;

const handlers = [
  ["GET", (order?: string) => GET(new Request(URL_FOR(order)))],
  ["POST", (order?: string, body = "") => POST(new Request(URL_FOR(order), { method: "POST", body }))],
] as const;

beforeEach(() => {
  confirmPayment.mockReset();
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe.each(handlers)("%s /api/webhooks/cardcom", (_method, call) => {
  it.each(["paid", "already_paid", "refunded", "in_review", "not_paid", "mismatch", "conflict", "other_terminal", "unknown_order"])(
    "answers 200 for %s",
    async (result) => {
      confirmPayment.mockResolvedValue(result);
      expect((await call(ORDER_ID)).status).toBe(200);
      expect(confirmPayment).toHaveBeenCalledWith(ORDER_ID);
    },
  );

  it("answers 503 while the payment is unfinished, so Cardcom retries later", async () => {
    confirmPayment.mockResolvedValue("unfinished");
    expect((await call(ORDER_ID)).status).toBe(503);
  });

  it("answers 500 when Cardcom or the database cannot be reached", async () => {
    confirmPayment.mockRejectedValue(new Error("HTTP 500"));
    expect((await call(ORDER_ID)).status).toBe(500);
  });

  it.each([undefined, "", "not-a-uuid"])("answers 200 without checking for order=%s", async (order) => {
    expect((await call(order)).status).toBe(200);
    expect(confirmPayment).not.toHaveBeenCalled();
  });
});

describe("body logging", () => {
  it("logs field names and ResponseCode only, and only when enabled", async () => {
    confirmPayment.mockResolvedValue("paid");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const body = JSON.stringify({ ResponseCode: 0, CardOwnerName: "דנה כהן", Last4: "1234" });

    await POST(new Request(URL_FOR(ORDER_ID), { method: "POST", body }));
    expect(info.mock.calls.flat().join(" ")).not.toContain("CardOwnerName");

    vi.stubEnv("CARDCOM_LOG_WEBHOOK_BODY", "1");
    info.mockClear();
    await POST(new Request(URL_FOR(ORDER_ID), { method: "POST", body }));
    const logged = info.mock.calls.flat().join(" ");
    expect(logged).toContain("CardOwnerName");
    expect(logged).toContain('"responseCode":0');
    expect(logged).not.toContain("דנה");
    expect(logged).not.toContain("1234");
  });
});
