// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { cardcomEnv, createLowProfile, currentTerminal, fromCardcomAmount, getLpResult, toCardcomAmount, toCurrency, toOutcome } =
  await import("./cardcom");

const ORDER_ID = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => reply(body, status));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function sentBody(fetchMock: ReturnType<typeof mockFetch>) {
  return JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
}

beforeEach(() => {
  vi.stubEnv("CARDCOM_TERMINAL", "1000");
  vi.stubEnv("CARDCOM_API_NAME", "test-api-name");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("amounts", () => {
  it("converts agorot to Cardcom's decimal amount and back", () => {
    expect(toCardcomAmount(9700)).toBe(97);
    expect(toCardcomAmount(1)).toBe(0.01);
    expect(fromCardcomAmount(97)).toBe(9700);
    expect(fromCardcomAmount(0.01)).toBe(1);
    expect(fromCardcomAmount(96.99999)).toBe(9700);
  });
});

describe("env", () => {
  it("throws an error naming a missing variable", () => {
    vi.stubEnv("CARDCOM_API_NAME", "");
    expect(() => cardcomEnv("CARDCOM_API_NAME")).toThrow("CARDCOM_API_NAME is not set");
  });

  it("parses the terminal as a whole number and rejects anything else", () => {
    expect(currentTerminal()).toBe(1000);
    vi.stubEnv("CARDCOM_TERMINAL", "10a");
    expect(() => currentTerminal()).toThrow("CARDCOM_TERMINAL");
  });
});

describe("toOutcome", () => {
  it("is paid only when both response codes are 0", () => {
    expect(toOutcome({ ResponseCode: 0, TranzactionInfo: { ResponseCode: 0 } })).toBe("paid");
  });

  it("treats a non-zero transaction code as unfinished (700/701 are holds, not charges)", () => {
    expect(toOutcome({ ResponseCode: 0, TranzactionInfo: { ResponseCode: 700 } })).toBe("unfinished");
  });

  it("treats an unknown code or an unfinished page as unfinished", () => {
    expect(toOutcome({ ResponseCode: 5033, Description: "x" })).toBe("unfinished");
    expect(toOutcome({ ResponseCode: 0 })).toBe("unfinished");
  });
});

describe("toCurrency", () => {
  it("maps CoinId 1 to ILS and passes anything else on as text", () => {
    expect(toCurrency(1)).toBe("ILS");
    expect(toCurrency(2)).toBe("2");
  });
});

describe("createLowProfile", () => {
  const input = {
    orderId: ORDER_ID,
    amountAgorot: 9700,
    productName: "קורס אילוף גורים מלא: כל מה שצריך לדעת בשנה הראשונה עם הכלב",
    buyer: { name: "דנה", email: "dana@example.com" },
    urls: {
      success: "https://adk9.co.il/checkout/result?order=" + ORDER_ID,
      failed: "https://adk9.co.il/checkout/result?order=" + ORDER_ID,
      webhook: "https://adk9.co.il/api/webhooks/cardcom?order=" + ORDER_ID,
    },
  };

  it("sends the server price, the order id and the document, and returns the page", async () => {
    const fetchMock = mockFetch({ ResponseCode: 0, LowProfileId: "AA-BB-CC", Url: "https://secure.cardcom.solutions/p/x" });
    await expect(createLowProfile(input)).resolves.toEqual({ lowProfileId: "AA-BB-CC", url: "https://secure.cardcom.solutions/p/x" });

    expect(fetchMock.mock.calls[0][0]).toBe("https://secure.cardcom.solutions/api/v11/LowProfile/Create");
    const body = sentBody(fetchMock);
    expect(body).toMatchObject({
      TerminalNumber: 1000,
      ApiName: "test-api-name",
      Operation: "ChargeOnly",
      Language: "he",
      ISOCoinId: 1,
      Amount: 97,
      ReturnValue: ORDER_ID,
      SuccessRedirectUrl: input.urls.success,
      FailedRedirectUrl: input.urls.failed,
      WebHookUrl: input.urls.webhook,
    });
    expect(body.ProductName).toHaveLength(50);
    expect(body.Document).toMatchObject({ Name: "דנה", Email: "dana@example.com", IsSendByEmail: true });
    const lines: { UnitCost: number; Quantity: number }[] = body.Document.Products;
    expect(lines.reduce((sum, l) => sum + l.UnitCost * l.Quantity, 0)).toBe(body.Amount);
    expect(body.UIDefinition).toEqual({ CardOwnerNameValue: "דנה", CardOwnerEmailValue: "dana@example.com", IsHideCardOwnerPhone: true });
  });

  it("leaves the cardholder name empty when the buyer has no name (checkout passes the email instead)", async () => {
    const fetchMock = mockFetch({ ResponseCode: 0, LowProfileId: "AA-BB-CC", Url: "https://secure.cardcom.solutions/p/x" });
    await createLowProfile({ ...input, buyer: { name: "dana@example.com", email: "dana@example.com" } });
    expect(sentBody(fetchMock).UIDefinition).toMatchObject({ CardOwnerNameValue: "", CardOwnerEmailValue: "dana@example.com" });
  });

  it("throws with Cardcom's code and description, not the request", async () => {
    mockFetch({ ResponseCode: 5033, Description: "terminal error" });
    await expect(createLowProfile(input)).rejects.toThrow("ResponseCode 5033: terminal error");
  });
});

describe("getLpResult", () => {
  it("returns the verified fields of a paid page", async () => {
    mockFetch({
      ResponseCode: 0,
      LowProfileId: "AA-BB-CC",
      ReturnValue: ORDER_ID,
      TranzactionInfo: { ResponseCode: 0, TranzactionId: 123456, Amount: 97, CoinId: 1 },
      DocumentInfo: { DocumentNumber: 789 },
    });
    await expect(getLpResult("AA-BB-CC")).resolves.toEqual({
      outcome: "paid",
      lowProfileId: "AA-BB-CC",
      transactionId: "123456",
      amountAgorot: 9700,
      currency: "ILS",
      returnValue: ORDER_ID,
      documentNumber: "789",
    });
  });

  it("returns only the outcome for a page that is not paid", async () => {
    mockFetch({ ResponseCode: 0, TranzactionInfo: { ResponseCode: 701 } });
    await expect(getLpResult("AA-BB-CC")).resolves.toEqual({ outcome: "unfinished" });
  });

  it("throws when Cardcom cannot be reached properly", async () => {
    mockFetch({}, 500);
    await expect(getLpResult("AA-BB-CC")).rejects.toThrow("HTTP 500");
  });
});
