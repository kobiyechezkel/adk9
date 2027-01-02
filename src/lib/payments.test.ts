// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rpc = vi.fn();
const maybeSingle = vi.fn();
const from = vi.fn(() => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: () => ({ from, rpc }) }));

const getLpResult = vi.fn();
vi.mock("@/lib/cardcom", () => ({ currentTerminal: () => 1000, getLpResult }));

const { confirmPayment, ACCESS_MONTHS } = await import("./payments");

const ORDER_ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const PENDING = {
  id: ORDER_ID,
  status: "pending",
  needs_review: false,
  review_reasons: [] as string[],
  cardcom_terminal: 1000,
  cardcom_low_profile_id: "AA-BB-CC",
};
const PAID_RESULT = {
  outcome: "paid",
  lowProfileId: "AA-BB-CC",
  transactionId: "123456",
  amountAgorot: 9700,
  currency: "ILS",
  returnValue: ORDER_ID,
  documentNumber: "789",
};

function order(row: object | null) {
  maybeSingle.mockResolvedValue({ data: row, error: null });
}

/** claim_order_check answers `claimed`; confirm_order_payment answers `confirmed`. */
function rpcAnswers(claimed: boolean, confirmed: string | null = "paid") {
  rpc.mockImplementation(async (name: string) =>
    name === "claim_order_check" ? { data: claimed, error: null } : { data: confirmed, error: null },
  );
}

const confirmCalls = () => rpc.mock.calls.filter(([name]) => name === "confirm_order_payment");

beforeEach(() => {
  rpc.mockReset();
  maybeSingle.mockReset();
  getLpResult.mockReset();
});

describe("confirmPayment", () => {
  it("confirms a paid result with Cardcom's echoed page id, its amount and 24 months", async () => {
    order(PENDING);
    rpcAnswers(true);
    getLpResult.mockResolvedValue(PAID_RESULT);

    await expect(confirmPayment(ORDER_ID)).resolves.toBe("paid");
    expect(getLpResult).toHaveBeenCalledWith("AA-BB-CC");
    expect(rpc).toHaveBeenCalledWith("confirm_order_payment", {
      p_order_id: ORDER_ID,
      p_low_profile_id: "AA-BB-CC",
      p_transaction_id: "123456",
      p_amount_agorot: 9700,
      p_currency: "ILS",
      p_document_number: "789",
      p_access_months: ACCESS_MONTHS,
    });
    expect(ACCESS_MONTHS).toBe(24);
  });

  it("passes the database's verdict through (mismatch, conflict)", async () => {
    order(PENDING);
    getLpResult.mockResolvedValue(PAID_RESULT);
    rpcAnswers(true, "mismatch");
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("mismatch");
    rpcAnswers(true, "conflict");
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("conflict");
  });

  it.each([
    ["other_terminal", { ...PENDING, cardcom_terminal: 2000 }],
    ["already_paid", { ...PENDING, status: "paid" }],
    ["refunded", { ...PENDING, status: "refunded" }],
    ["in_review", { ...PENDING, needs_review: true }],
    ["unfinished", { ...PENDING, cardcom_low_profile_id: null }],
  ])("returns %s without calling Cardcom", async (expected, row) => {
    order(row);
    await expect(confirmPayment(ORDER_ID)).resolves.toBe(expected);
    expect(getLpResult).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("returns unfinished without calling Cardcom when the claim fails", async () => {
    order(PENDING);
    rpcAnswers(false);
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("unfinished");
    expect(getLpResult).not.toHaveBeenCalled();
  });

  it.each([
    ["a wrong ReturnValue", { ...PAID_RESULT, returnValue: "another-order" }],
    ["a missing transaction id", { ...PAID_RESULT, transactionId: undefined }],
    ["a missing amount", { ...PAID_RESULT, amountAgorot: undefined }],
  ])("never confirms a paid result with %s, and flags it for review", async (_label, result) => {
    order(PENDING);
    rpc.mockImplementation(async () => ({ data: true, error: null }));
    getLpResult.mockResolvedValue(result);
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("in_review");
    expect(confirmCalls()).toHaveLength(0);
    expect(rpc).toHaveBeenCalledWith("flag_order_malformed", { p_order_id: ORDER_ID });
  });

  it("stays unfinished when the malformed order was settled meanwhile", async () => {
    order(PENDING);
    rpc.mockImplementation(async (name: string) => ({ data: name === "claim_order_check", error: null }));
    getLpResult.mockResolvedValue({ ...PAID_RESULT, transactionId: undefined });
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("unfinished");
  });

  it("never asks Cardcom again about an order Kobi marked handled", async () => {
    order({ ...PENDING, review_reasons: ["malformed_result"] });
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("unfinished");
    expect(rpc).not.toHaveBeenCalled();
    expect(getLpResult).not.toHaveBeenCalled();
  });

  it("matches Cardcom's lower-case ReturnValue when the order id arrives in capitals", async () => {
    order(PENDING);
    rpcAnswers(true);
    getLpResult.mockResolvedValue(PAID_RESULT);
    await expect(confirmPayment(ORDER_ID.toUpperCase())).resolves.toBe("paid");
    expect(rpc).not.toHaveBeenCalledWith("flag_order_malformed", expect.anything());
    expect(confirmCalls()[0][1]).toMatchObject({ p_order_id: ORDER_ID });
  });

  it("neither confirms nor flags a non-zero response code", async () => {
    order(PENDING);
    rpcAnswers(true);
    getLpResult.mockResolvedValue({ outcome: "unfinished" });
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("unfinished");
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(["claim_order_check"]);
  });

  it("writes nothing for not_paid", async () => {
    order(PENDING);
    rpcAnswers(true);
    getLpResult.mockResolvedValue({ outcome: "not_paid" });
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("not_paid");
    expect(confirmCalls()).toHaveLength(0);
  });

  it("stays unfinished on a repeat check with an unknown code", async () => {
    order(PENDING);
    rpcAnswers(true);
    getLpResult.mockResolvedValue({ outcome: "unfinished" });
    await confirmPayment(ORDER_ID);
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("unfinished");
    expect(confirmCalls()).toHaveLength(0);
  });

  it("returns unknown_order for a missing or malformed order id, without a lookup for the malformed one", async () => {
    order(null);
    await expect(confirmPayment(ORDER_ID)).resolves.toBe("unknown_order");
    from.mockClear();
    await expect(confirmPayment("not-a-uuid")).resolves.toBe("unknown_order");
    expect(from).not.toHaveBeenCalled();
  });

  it("throws when Cardcom cannot be reached", async () => {
    order(PENDING);
    rpcAnswers(true);
    getLpResult.mockRejectedValue(new Error("Cardcom /LowProfile/GetLpResult failed: HTTP 500"));
    await expect(confirmPayment(ORDER_ID)).rejects.toThrow("HTTP 500");
  });

  it("throws on a database error", async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { message: "db down" } });
    await expect(confirmPayment(ORDER_ID)).rejects.toThrow("db down");
  });
});
