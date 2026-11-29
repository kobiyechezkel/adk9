"use client";

import { useEffect } from "react";

/**
 * Marks the page as scrolled once the top 10px has left the screen, by watching a
 * sentinel at the top of the document (no scroll handler). From lg up, the header
 * reads `html[data-scrolled]` and morphs into an inset bar (globals.css).
 */
export function HeaderScrollState() {
  useEffect(() => {
    const sentinel = document.querySelector("[data-header-sentinel]");
    if (!sentinel) return;
    const root = document.documentElement;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete root.dataset.scrolled;
      else root.dataset.scrolled = "";
    });
    io.observe(sentinel);
    return () => {
      io.disconnect();
      delete root.dataset.scrolled;
    };
  }, []);

  return <div aria-hidden="true" data-header-sentinel="" className="pointer-events-none absolute inset-x-0 top-0 h-[10px]" />;
}
