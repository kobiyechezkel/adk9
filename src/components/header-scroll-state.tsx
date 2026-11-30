"use client";

import { useEffect } from "react";

/**
 * Marks the page as scrolled once the top 32px has left the screen, by watching a
 * sentinel at the top of the document (no scroll handler). From lg up, the header
 * reads `html[data-scrolled]` and morphs into an inset bar (globals.css).
 */
export function HeaderScrollState() {
  useEffect(() => {
    const sentinel = document.querySelector("[data-header-sentinel]");
    if (!sentinel) return;
    const root = document.documentElement;
    let frame = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) delete root.dataset.scrolled;
      else root.dataset.scrolled = "";
      // The first callback only reports where the page already is (a reload or a back navigation
      // can open it mid-scroll). Turn the morph's transitions on after that state has painted, so it
      // snaps into place instead of playing as an entrance nobody asked for.
      if (!("scrollReady" in root.dataset) && !frame) {
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            root.dataset.scrollReady = "";
          });
        });
      }
    });
    io.observe(sentinel);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      delete root.dataset.scrolled;
      delete root.dataset.scrollReady;
    };
  }, []);

  return <div aria-hidden="true" data-header-sentinel="" className="pointer-events-none absolute inset-x-0 top-0 h-[32px]" />;
}
