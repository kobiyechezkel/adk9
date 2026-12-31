"use client";

import { useState, useTransition } from "react";
import { checkWithCardcom, markHandled, markRefunded, type OrderActionResult } from "./actions";

const ACTIONS = {
  refund: { run: markRefunded, label: "סמן כהוחזר", busy: "מסמן…", confirm: true },
  check: { run: checkWithCardcom, label: "בדיקה מול Cardcom", busy: "בודק…", confirm: false },
  handled: { run: markHandled, label: "סמן כטופל", busy: "מסמן…", confirm: false },
} as const;

/** One order action. "Mark as refunded" asks for a second press, like revoking access at /admin/students. */
export function OrderAction({ kind, orderId, label }: { kind: keyof typeof ACTIONS; orderId: string; label: string }) {
  const action = ACTIONS[kind];
  const [armed, setArmed] = useState(false);
  const [result, setResult] = useState<OrderActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  function press() {
    if (pending) return;
    if (action.confirm && !armed) return setArmed(true);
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
