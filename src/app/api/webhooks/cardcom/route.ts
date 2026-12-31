import { UUID } from "@/lib/mux";
import { confirmPayment } from "@/lib/payments";

/**
 * Cardcom webhook (design: docs/designs/sprint-7-payments-draft.md, step 7). The body is never trusted:
 * it only signals that `?order=<id>` may have a result, and confirmPayment asks Cardcom itself.
 * 200 when processing ended (Cardcom stops retrying), 503 while the payment is unfinished, 500 when
 * Cardcom or the database could not be reached. GET and POST both, until a test run shows Cardcom's method.
 */

function log(level: "info" | "warn" | "error", fields: Record<string, unknown>) {
  console[level](JSON.stringify({ scope: "cardcom-webhook", ...fields }));
}

/** Field names only (and any ResponseCode), never values: the body may hold personal data. */
async function logBodyShape(request: Request, url: URL) {
  if (process.env.CARDCOM_LOG_WEBHOOK_BODY !== "1") return;
  const raw = await request.text().catch(() => "");
  let fields: string[] = [];
  let responseCode: unknown;
  try {
    const json = JSON.parse(raw) as Record<string, unknown>;
    fields = Object.keys(json);
    responseCode = json.ResponseCode;
  } catch {
    const form = new URLSearchParams(raw);
    fields = [...form.keys()];
    responseCode = form.get("ResponseCode") ?? undefined;
  }
  log("info", { method: request.method, query: [...url.searchParams.keys()], fields, responseCode });
}

async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  await logBodyShape(request, url);

  const orderId = url.searchParams.get("order") ?? "";
  if (!UUID.test(orderId)) {
    log("warn", { result: "malformed-order" });
    return new Response(null, { status: 200 });
  }

  try {
    const result = await confirmPayment(orderId);
    log(["paid", "already_paid", "unfinished"].includes(result) ? "info" : "warn", { orderId, result });
    return new Response(null, { status: result === "unfinished" ? 503 : 200 });
  } catch (err) {
    log("error", { orderId, error: err instanceof Error ? err.message : String(err) });
    return new Response(null, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
