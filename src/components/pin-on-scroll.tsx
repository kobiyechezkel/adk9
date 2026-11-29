"use client";

import { useEffect } from "react";

/**
 * Sheets marked `data-pin` (see Sheet `pin`) are pinned to the wall once, the first
 * time they scroll into view. Sheets already on screen at load stay still, and with
 * no script every sheet is simply visible (the hidden state is only ever set here).
 */
export function PinOnScroll() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.pin = "in";
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    for (const el of document.querySelectorAll<HTMLElement>("[data-pin]")) {
      if (el.dataset.pin === "in") continue;
      if (el.dataset.pin !== "pending" && el.getBoundingClientRect().top < window.innerHeight * 0.9) continue;
      el.dataset.pin = "pending";
      io.observe(el);
    }
    return () => io.disconnect();
  }, []);
  return null;
}
