/** Pure helpers for /admin/orders, shared by the page and its tests. */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/**
 * A pending order whose Cardcom page is at least 30 minutes old: Cardcom's webhook retries may have run out,
 * so Kobi can ask Cardcom by hand. Younger ones are still in progress. No upper limit: age doesn't prove the
 * buyer didn't pay.
 */
export function inStuckWindow(pageCreatedAt: string | null, now: number): boolean {
  if (!pageCreatedAt) return false;
  const age = now - Date.parse(pageCreatedAt);
  return age >= 30 * MINUTE;
}

/** "לפני 5 דקות", "לפני 3 שעות", "לפני 2 ימים". */
export function ageLabel(since: string, now: number): string {
  const age = Math.max(0, now - Date.parse(since));
  if (age < HOUR) return `לפני ${Math.max(1, Math.floor(age / MINUTE))} דק׳`;
  if (age < 48 * HOUR) return `לפני ${Math.floor(age / HOUR)} שע׳`;
  return `לפני ${Math.floor(age / (24 * HOUR))} ימים`;
}

/** The reasons confirm_order_payment writes, in Kobi's words. An unknown one shows as written. */
export const REVIEW_REASON: Record<string, string> = {
  mismatch: "הסכום, המטבע או מזהה הדף לא תואמים להזמנה. הגישה לא נפתחה.",
  transaction_reused: "מספר העסקה כבר שייך להזמנה אחרת. הגישה לא נפתחה.",
  duplicate_purchase: "לתלמיד כבר הייתה גישה לקורס כשהתשלום נקלט. אולי צריך להחזיר כסף.",
  no_document: "Cardcom לא החזירה מספר חשבונית. בדקו את המסמך בממשק של Cardcom.",
  course_unavailable: "הקורס לא היה מפורסם כשהתשלום נקלט (אורכב או הוחזר לטיוטה), ולכן התלמיד לא רואה אותו. כנראה צריך להחזיר כסף, או לפרסם את הקורס מחדש.",
  malformed_result: "Cardcom דיווחה שהדף שולם, אבל בלי מספר עסקה או סכום, או עם הזמנה אחרת. הגישה לא נפתחה. בדקו בממשק של Cardcom.",
};

export const STATUS_LABEL = { pending: "ממתין", paid: "שולם", refunded: "הוחזר" } as const;

export const PER_PAGE = 50;

/** `?page=` as a whole number from 1; anything else is page 1. */
export function pageNumber(raw: string | string[] | undefined): number {
  const n = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(n) && n > 1 ? n : 1;
}
