import "server-only";

/**
 * The only module that talks to Cardcom (API v11). Design: docs/designs/sprint-7-payments-draft.md, step 3.
 * Plain fetch, no SDK. Never logs the API name, card fields or whole responses: errors carry only
 * Cardcom's ResponseCode and Description.
 */

const API = "https://secure.cardcom.solutions/api/v11";
const TIMEOUT_MS = 15_000;
const PRODUCT_NAME_MAX = 50;

/** [open: document type] Which tax document Cardcom issues with the charge. */
export const DOCUMENT_TYPE = "TaxInvoiceAndReceipt";

/** [open: filled from test run 2] Codes that mean a final decline. Until then every non-success answer is "unfinished". */
export const DECLINE_CODES: readonly number[] = [];

type CardcomVar = "CARDCOM_TERMINAL" | "CARDCOM_API_NAME";

/** Reads only the variables the calling path needs (mirrors muxEnv in src/lib/mux.ts). */
export function cardcomEnv<K extends CardcomVar>(...names: K[]): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} is not set (server-only, see .env.example).`);
    out[name] = value;
  }
  return out;
}

/**
 * Whether any signed-in buyer may pay on this deployment. Only the Live context sets CARDCOM_LIVE=1.
 * Everywhere else (Deploy Previews, branches, local) only an admin may start a payment: previews are public
 * and share the production database, so a test-card payment there would open real access.
 */
export function paymentsOpenToAll(): boolean {
  return process.env.CARDCOM_LIVE === "1";
}

/** The terminal this deployment charges on, as stored on each order. */
export function currentTerminal(): number {
  const { CARDCOM_TERMINAL } = cardcomEnv("CARDCOM_TERMINAL");
  const terminal = Number(CARDCOM_TERMINAL);
  if (!Number.isInteger(terminal) || terminal <= 0) throw new Error("CARDCOM_TERMINAL is not a whole number.");
  return terminal;
}

/** 9700 agorot -> 97 (Cardcom's decimal amount, 2 places). */
export function toCardcomAmount(agorot: number): number {
  return Math.round(agorot) / 100;
}

/** 97 -> 9700 agorot; rounds away float noise such as 96.99999. */
export function fromCardcomAmount(amount: number): number {
  return Math.round(amount * 100);
}

type CardcomResponse = { ResponseCode?: unknown; Description?: unknown; [key: string]: unknown };

async function cardcomPost(path: string, body: Record<string, unknown>): Promise<CardcomResponse> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = (await res.json().catch(() => null)) as CardcomResponse | null;
  if (!res.ok || !data) throw new Error(`Cardcom ${path} failed: HTTP ${res.status}`);
  return data;
}

function describeError(path: string, data: CardcomResponse): Error {
  return new Error(`Cardcom ${path} returned ResponseCode ${String(data.ResponseCode)}: ${String(data.Description ?? "")}`);
}

export type CreateLowProfileInput = {
  orderId: string;
  amountAgorot: number;
  productName: string;
  buyer: { name: string; email: string };
  urls: { success: string; failed: string; webhook: string };
};

/** Creates the hosted payment page. The price comes from the order, never from the browser. */
export async function createLowProfile(input: CreateLowProfileInput): Promise<{ lowProfileId: string; url: string }> {
  const { CARDCOM_API_NAME } = cardcomEnv("CARDCOM_API_NAME");
  const amount = toCardcomAmount(input.amountAgorot);
  const title = input.productName.slice(0, PRODUCT_NAME_MAX);
  const path = "/LowProfile/Create";
  const data = await cardcomPost(path, {
    TerminalNumber: currentTerminal(),
    ApiName: CARDCOM_API_NAME,
    Operation: "ChargeOnly",
    Language: "he",
    ISOCoinId: 1,
    Amount: amount,
    ReturnValue: input.orderId,
    ProductName: title,
    SuccessRedirectUrl: input.urls.success,
    FailedRedirectUrl: input.urls.failed,
    WebHookUrl: input.urls.webhook,
    // Fewer fields for the buyer (article 503). Both stay editable; the email also serves 3D Secure.
    // Checkout falls back to the email as the name; an email is not a cardholder name.
    UIDefinition: {
      CardOwnerNameValue: input.buyer.name === input.buyer.email ? "" : input.buyer.name,
      CardOwnerEmailValue: input.buyer.email,
      IsHideCardOwnerPhone: true,
    },
    Document: {
      DocumentTypeToCreate: DOCUMENT_TYPE,
      Name: input.buyer.name,
      Email: input.buyer.email,
      IsSendByEmail: true,
      Products: [{ Description: title, UnitCost: amount, Quantity: 1 }],
    },
  });
  const lowProfileId = typeof data.LowProfileId === "string" ? data.LowProfileId : "";
  const url = typeof data.Url === "string" ? data.Url : "";
  if (data.ResponseCode !== 0 || !lowProfileId || !url) throw describeError(path, data);
  return { lowProfileId, url };
}

export type LpOutcome = "paid" | "not_paid" | "unfinished";

export type LpResult = {
  outcome: LpOutcome;
  lowProfileId?: string;
  transactionId?: string;
  amountAgorot?: number;
  currency?: string;
  returnValue?: string;
  documentNumber?: string;
};

type TranzactionInfo = { ResponseCode?: unknown; TranzactionId?: unknown; Amount?: unknown; CoinId?: unknown };

/** paid only when both ResponseCodes are 0; a listed decline code is not_paid; anything else unfinished. */
export function toOutcome(response: CardcomResponse): LpOutcome {
  const info = response.TranzactionInfo as TranzactionInfo | undefined;
  if (response.ResponseCode === 0 && info?.ResponseCode === 0) return "paid";
  const code = typeof info?.ResponseCode === "number" ? info.ResponseCode : response.ResponseCode;
  if (typeof code === "number" && DECLINE_CODES.includes(code)) return "not_paid";
  return "unfinished";
}

/** CoinId 1 is ILS; any other value is passed on as text, which the database records as a mismatch. */
export function toCurrency(coinId: unknown): string {
  return coinId === 1 ? "ILS" : String(coinId);
}

function text(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

/** Asks Cardcom for the verified result of a payment page. Only this answer decides access. */
export async function getLpResult(lowProfileId: string): Promise<LpResult> {
  const { CARDCOM_API_NAME } = cardcomEnv("CARDCOM_API_NAME");
  const data = await cardcomPost("/LowProfile/GetLpResult", {
    TerminalNumber: currentTerminal(),
    ApiName: CARDCOM_API_NAME,
    LowProfileId: lowProfileId,
  });
  const outcome = toOutcome(data);
  if (outcome !== "paid") return { outcome };
  const info = data.TranzactionInfo as TranzactionInfo;
  const document = data.DocumentInfo as { DocumentNumber?: unknown } | undefined;
  return {
    outcome,
    lowProfileId: text(data.LowProfileId),
    transactionId: text(info.TranzactionId),
    amountAgorot: typeof info.Amount === "number" ? fromCardcomAmount(info.Amount) : undefined,
    currency: toCurrency(info.CoinId),
    returnValue: text(data.ReturnValue),
    documentNumber: text(document?.DocumentNumber),
  };
}
