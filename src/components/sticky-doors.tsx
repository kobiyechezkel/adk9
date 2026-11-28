"use client";

import { useEffect, useState } from "react";
import { TearTab } from "./notice";

/** Id of an on-page tab fringe. While it is on screen the bar stays out of the way. */
export const HERO_TABS_ID = "hero-tabs";

/**
 * Mobile bottom bar with both primary actions, so the two doors stay reachable
 * with the menu closed on every public page. Hidden from xl up, where the header
 * carries them.
 */
export function StickyDoors() {
  const [heroVisible, setHeroVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById(HERO_TABS_ID);
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setHeroVisible(entry.isIntersecting), {
      rootMargin: "0px 0px -40px 0px",
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <nav
      aria-label="פעולות ראשיות"
      data-testid="sticky-doors"
      inert={heroVisible}
      className={`on-wall fixed inset-x-0 bottom-0 z-30 border-t border-white/10 px-3 pt-0 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(20_2_6/0.6)] transition-transform duration-300 ease-out motion-reduce:transition-none xl:hidden ${
        heroVisible ? "translate-y-full" : "translate-y-0"
      }`}
    >
      <div className="mx-auto flex max-w-md gap-2">
        <TearTab kind="assessment" tone="paper" className="min-h-14" />
        <TearTab kind="courses" tone="paper" className="min-h-14" />
      </div>
    </nav>
  );
}
