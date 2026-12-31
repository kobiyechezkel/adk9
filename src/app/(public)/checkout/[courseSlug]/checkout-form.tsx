"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { FormMessage } from "@/components/auth/form-parts";
import { ArrowLink } from "@/components/ui/arrow-link";
import { buttonClasses } from "@/components/ui/button-link";
import { startCheckout, type CheckoutState } from "./actions";

/** One button, no fields: the action reads the price from the database, never from this form. */
export function CheckoutForm({ courseSlug }: { courseSlug: string }) {
  const [state, action] = useActionState(startCheckout.bind(null, courseSlug), {} as CheckoutState);

  if (state.hasAccess) {
    return (
      <div className="mt-8 space-y-4">
        <FormMessage tone="notice">{state.error}</FormMessage>
        <ArrowLink href={`/learn/${courseSlug}`}>לצפייה בקורס</ArrowLink>
      </div>
    );
  }

  return (
    <form action={action} className="mt-8 space-y-4">
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <PayButton />
    </form>
  );
}

function PayButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      aria-disabled={pending || undefined}
      onClick={(e) => {
        // A second press while the page is being created would only reuse the same order; still, one is enough.
        if (pending) e.preventDefault();
      }}
      className={buttonClasses("primary", "md", "w-full sm:w-auto sm:min-w-64 aria-disabled:cursor-wait aria-disabled:opacity-70")}
    >
      {pending ? "פותחים את דף התשלום…" : "לתשלום"}
    </button>
  );
}
