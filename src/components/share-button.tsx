"use client";

import { useState } from "react";
import { buttonClasses } from "@/components/ui/button-link";

/**
 * Shares the current page: the phone's share sheet where there is one, else copies the address.
 * Closing the share sheet is not an error and does not fall back to copying.
 */
export function ShareButton({ title, className = "" }: { title: string; className?: string }) {
  const [message, setMessage] = useState("");

  async function share() {
    setMessage("");
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch (e) {
        if ((e as Error)?.name !== "AbortError") setMessage("לא ניתן לשתף כרגע.");
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("הקישור הועתק");
    } catch {
      setMessage("לא ניתן להעתיק כרגע. אפשר להעתיק את הכתובת משורת הדפדפן.");
    }
  }

  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
      <button type="button" onClick={share} className={buttonClasses("secondary", "md")}>
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5">
          <path d="M10 3v10M6 7l4-4 4 4M4 11v5h12v-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        שיתוף המאמר
      </button>
      <p aria-live="polite" className="font-bold">
        {message}
      </p>
    </div>
  );
}
