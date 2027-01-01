"use client";

import { useEffect, useState } from "react";
import { TearTab } from "./notice";

/** Id of the hero's tab fringe. */
export const HERO_TABS_ID = "hero-tabs";

/**
 * Marks an on-page fringe holding BOTH tabs. While one is fully on screen the bar
 * stays out of the way. Never put it on a single tab, or one door would show alone.
 */
export const TAB_FRINGE_ATTR = "data-tab-fringe";

/** A fringe cut by the fold doesn't count: the bar stays until the pair is whole. */
const FULLY_VISIBLE = 0.98;

/**
 * Mobile bottom bar with both primary actions, so the two doors stay reachable
 * with the menu closed on every public page. On the home page it carries the free start. Hidden from xl up, where the header
 * carries them; it also steps aside while the mobile drawer is open (globals.css).
 */
export function StickyDoors() {
  const [fringeVisible, setFringeVisible] = useState(false);

  useEffect(() => {
    const targets = document.querySelectorAll(`[${TAB_FRINGE_ATTR}]`);
    if (targets.length === 0) return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= FULLY_VISIBLE) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        setFringeVisible(visible.size > 0);
      },
      { rootMargin: "0px 0px -40px 0px", threshold: [0, FULLY_VISIBLE, 1] },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="פעולות ראשיות"
      data-testid="sticky-doors"
      inert={fringeVisible}
      className={`sticky-doors on-wall fixed inset-x-0 bottom-0 z-30 border-t border-white/10 px-3 pt-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(20_2_6/0.6)] transition-transform duration-300 ease-out motion-reduce:transition-none xl:hidden ${
        fringeVisible ? "translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="sticky-pair mx-auto flex max-w-md gap-2">
        <TearTab kind="assessment" tone="paper" className="min-h-14" />
        <TearTab kind="courses" tone="paper" className="min-h-14" />
      </div>
      {/* On a page with the free start, the bar carries that one action instead (globals.css). */}
      <div className="sticky-free mx-auto flex max-w-md">
        <TearTab kind="free" tone="paper" className="min-h-14" />
      </div>
    </nav>
  );
}
