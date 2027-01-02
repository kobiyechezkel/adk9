import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { coursesCta, primaryCta, startFreeCta, type NavLink } from "@/config/site";

/**
 * Notice-board primitives: a printed sheet pinned to the wall, its strip of tape,
 * and the tear-off tabs that carry the two primary actions.
 */

export function Sheet({
  children,
  className = "",
  tilt = 0,
  tape = true,
  pin = false,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  /** Degrees. Keep within ±1 on sheets that carry text. */
  tilt?: number;
  tape?: boolean;
  /** Pin onto the wall the first time it scrolls into view (PinOnScroll). Leave off above the fold. */
  pin?: boolean;
  as?: "div" | "article" | "li";
}) {
  return (
    <Tag
      className={`relative rounded-sheet bg-background text-foreground shadow-sheet [--focus-ring:var(--color-focus)] ${className}`}
      style={tilt ? { rotate: `${tilt}deg`, "--tilt": `${tilt}deg` } as CSSProperties : undefined}
      {...(pin ? { "data-pin": "" } : {})}
    >
      {tape && <Tape />}
      {children}
    </Tag>
  );
}

export function Tape({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -top-3 left-1/2 z-10 h-7 w-24 -translate-x-1/2 -rotate-3 bg-tape/80 shadow-[0_1px_2px_rgb(20_2_6/0.2)] ${className}`}
    />
  );
}

type TabKind = "assessment" | "courses" | "free";

const tabLinks: Record<TabKind, NavLink> = {
  assessment: primaryCta,
  courses: coursesCta,
  free: startFreeCta,
};

/** A single tear-off tab. The two doors always share one size and one fill. */
export function TearTab({
  kind,
  className = "",
  testId,
  tone = "bordeaux",
}: {
  kind: TabKind;
  className?: string;
  testId?: string;
  /** bordeaux: on a paper sheet. paper: straight on the wall, where a bordeaux fill would sink. outline: a door under the free start. */
  tone?: "bordeaux" | "paper" | "outline";
}) {
  const link = tabLinks[kind];
  const toneClass =
    tone === "paper"
      ? // Paper on the wall: ink focus ring drawn inset, where it contrasts and can't be clipped.
        "bg-background text-brand hover:bg-surface [--focus-offset:-5px] [--focus-ring:var(--color-focus)]"
      : tone === "outline"
        ? "border-2 border-brand text-brand hover:bg-surface"
        : "bg-brand text-brand-contrast hover:bg-brand-hover";
  return (
    <Link
      href={link.href}
      data-testid={testId}
      className={`tear-tab flex min-h-[4.5rem] flex-1 items-center justify-center gap-2.5 rounded-b-[3px] px-3 py-3 text-center text-[1.0625rem] leading-tight font-bold sm:text-lg ${toneClass} ${className}`}
    >
      <TabIcon kind={kind} className="hidden size-6 shrink-0 sm:block" />
      <span className="text-balance">{link.label}</span>
    </Link>
  );
}

/**
 * The perforated fringe at the foot of a sheet holding both tabs side by side. `free` puts the free start
 * above them as the one filled tab, and prints the two doors as an equal outlined pair.
 */
export function TabFringe({ id, className = "", free = false }: { id?: string; className?: string; free?: boolean }) {
  if (free) {
    return (
      <div id={id} data-tab-fringe="" data-free-start="" className={`perforation space-y-2 pt-3 ${className}`}>
        <div className="flex">
          <TearTab kind="free" />
        </div>
        <div className="flex gap-2">
          <TearTab kind="assessment" tone="outline" className="min-h-14" />
          <TearTab kind="courses" tone="outline" className="min-h-14" />
        </div>
      </div>
    );
  }
  return (
    <div id={id} data-tab-fringe="" className={`perforation flex gap-2 pt-3 ${className}`}>
      <TearTab kind="assessment" />
      <TearTab kind="courses" />
    </div>
  );
}

export function TabIcon({ kind, className = "size-6 shrink-0" }: { kind: TabKind; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {kind === "assessment" ? (
        // Clipboard with a check: a short questionnaire about your dog.
        <>
          <rect x="5" y="4.5" width="14" height="16" rx="1.5" />
          <path d="M9 4.5V3.5h6v1" />
          <path d="M9 12.5l2 2 4-4.5" />
        </>
      ) : (
        // Screen with a play mark: video lessons.
        <>
          <rect x="3" y="5" width="18" height="12" rx="1.5" />
          <path d="M10.5 8.75v4.5l3.75-2.25z" />
          <path d="M8 20h8" />
        </>
      )}
    </svg>
  );
}

/** Rubber stamp in logo red. Carries real text (only confirmed facts). */
export function Stamp({ lines, className = "" }: { lines: [string, string]; className?: string }) {
  return (
    <p
      className={`stamp-drop flex size-24 -rotate-[8deg] flex-col items-center justify-center rounded-full border-[3px] border-logo text-center font-display leading-[0.85] text-logo outline-2 outline-offset-[3px] outline-logo outline-dashed ${className}`}
    >
      {/* The numeral is Assistant 800: Karantina's hooked 7 reads as a Hebrew ד/ר. */}
      <span className="font-sans text-4xl leading-none font-extrabold">{lines[0]}</span>
      <span className="text-lg">{lines[1]}</span>
    </p>
  );
}
