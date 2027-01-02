"use client";

import { useRef, useState, useTransition } from "react";
import { checkWithCardcom, markHandled, markRefunded, type OrderActionResult } from "./actions";

const ACTIONS = {
  refund: { run: markRefunded, label: "סמן כהוחזר", busy: "מסמן…", confirm: true },
  check: { run: checkWithCardcom, label: "בדיקה מול Cardcom", busy: "בודק…", confirm: false },
  handled: { run: markHandled, label: "סמן כטופל", busy: "מסמן…", confirm: true },
} as const;

/** A confirming press this soon after the last one is a double click or a held key (same rule as /free). */
const CONFIRM_AFTER_MS = 600;

/**
 * One order action. "Mark as refunded" (ends the buyer's access) and "mark as handled" (lets the buyer
 * pay again) can't be undone here, so they ask for a second press.
 */
export function OrderAction({ kind, orderId, label }: { kind: keyof typeof ACTIONS; orderId: string; label: string }) {
  const action = ACTIONS[kind];
  const [armed, setArmed] = useState(false);
  const [result, setResult] = useState<OrderActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const lastPress = useRef(0);

  function press() {
    if (pending) return;
    const sinceLast = Date.now() - lastPress.current;
    lastPress.current = Date.now();
    if (action.confirm && !armed) return setArmed(true);
    if (action.confirm && sinceLast < CONFIRM_AFTER_MS) return;
    setResult(null);
    startTransition(async () => {
      setResult(await action.run(orderId).catch(() => ({ ok: false as const, message: "אין חיבור כרגע. נסו שוב." })));
      setArmed(false);
    });
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={press}
        // Enter clicks a button on every key repeat; a slow OS repeat would pass the time check, so only a fresh press counts.
        onKeyDown={(e) => {
          if (e.repeat && e.key === "Enter") e.preventDefault();
        }}
        onBlur={() => setArmed(false)}
        aria-disabled={pending || undefined}
        aria-label={armed ? `לאשר: ${action.label}, ${label}` : `${action.label}, ${label}`}
        className="inline-flex min-h-11 items-center font-bold text-brand underline decoration-2 underline-offset-[0.2em] aria-disabled:text-muted"
      >
        {pending ? action.busy : armed ? "ללחוץ שוב לאישור" : action.label}
      </button>
      {result && (
        <p role={result.ok ? "status" : "alert"} className={`text-sm font-bold ${result.ok ? "" : "text-brand"}`}>
          {result.message}
        </p>
      )}
    </div>
  );
}
