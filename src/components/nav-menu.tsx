"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { NavItem, NavLink } from "@/config/site";
import { TearTab } from "./notice";

type Props = {
  items: NavItem[];
  authLinks: NavLink[];
  /** Always-visible call to action (stays reachable when the menu is closed). */
  cta: ReactNode;
};

/** Links set on the paper panels (dropdowns, drawer). py-2.5 gives a 44px tap height. */
const linkClass = "rounded-sm px-3 py-2.5 font-semibold hover:bg-surface";
/** Top-level links set straight on the wall. */
const wallLinkClass = "rounded-sm px-3 py-2 font-semibold text-white hover:bg-white/10";

export function NavMenu({ items, authLinks, cta }: Props) {
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const drawerToggleRef = useRef<HTMLButtonElement>(null);

  // Escape closes the innermost open menu and returns focus to its trigger.
  useEffect(() => {
    if (!openGroup && !drawerOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (openGroup) {
        triggerRefs.current[openGroup]?.focus();
        setOpenGroup(null);
      } else if (drawerOpen) {
        setDrawerOpen(false);
        drawerToggleRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpenGroup(null);
        setDrawerOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [openGroup, drawerOpen]);

  // Lets the sticky bottom bar step aside so it never covers the drawer's last rows.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-drawer-open", drawerOpen);
    return () => document.documentElement.removeAttribute("data-drawer-open");
  }, [drawerOpen]);

  const closeAll = () => {
    setOpenGroup(null);
    setDrawerOpen(false);
  };

  return (
    <div ref={rootRef} className="flex flex-1 items-center justify-end gap-2 self-stretch lg:justify-between">
      {/* Desktop */}
      <nav aria-label="ניווט ראשי" className="hidden lg:block">
        <ul className="flex items-center gap-1">
          {items.map((item) =>
            item.kind === "link" ? (
              <li key={item.href}>
                <Link href={item.href} className={wallLinkClass} onClick={closeAll}>
                  {item.label}
                </Link>
              </li>
            ) : (
              <li key={item.id} className="relative">
                <button
                  type="button"
                  ref={(el) => {
                    triggerRefs.current[item.id] = el;
                  }}
                  aria-expanded={openGroup === item.id}
                  aria-controls={`nav-${item.id}-menu`}
                  onClick={() => setOpenGroup((cur) => (cur === item.id ? null : item.id))}
                  className={`${wallLinkClass} inline-flex items-center gap-1`}
                >
                  {item.label}
                  <Chevron open={openGroup === item.id} />
                </button>
                <ul
                  id={`nav-${item.id}-menu`}
                  hidden={openGroup !== item.id}
                  className="absolute start-0 top-full z-20 mt-1 min-w-48 rounded-sheet bg-background p-2 text-foreground shadow-sheet [--focus-ring:var(--color-focus)]"
                >
                  {item.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={`${linkClass} block`} onClick={closeAll}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ),
          )}
        </ul>
      </nav>

      <div className="flex items-center gap-2 self-stretch">
        <ul className="hidden items-center gap-1 lg:flex">
          {authLinks.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={wallLinkClass}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
        {cta}
        <button
          type="button"
          ref={drawerToggleRef}
          aria-expanded={drawerOpen}
          aria-controls="nav-drawer"
          aria-label={drawerOpen ? "סגירת תפריט" : "פתיחת תפריט"}
          onClick={() => setDrawerOpen((open) => !open)}
          className="inline-flex size-11 items-center justify-center rounded-sm text-white hover:bg-white/10 lg:hidden"
        >
          <MenuIcon open={drawerOpen} />
        </button>
      </div>

      {/* Mobile drawer */}
      <nav
        id="nav-drawer"
        aria-label="ניווט ראשי"
        data-open={drawerOpen}
        className="nav-drawer absolute inset-x-0 top-full z-20 max-h-[calc(100dvh-4rem)] overflow-y-auto bg-background text-foreground shadow-sheet [--focus-ring:var(--color-focus)] lg:hidden"
      >
        <ul className="mx-auto flex max-w-site flex-col gap-1 px-4 py-4">
          {items.map((item) =>
            item.kind === "link" ? (
              <li key={item.href}>
                <Link href={item.href} className={`${linkClass} block`} onClick={closeAll}>
                  {item.label}
                </Link>
              </li>
            ) : (
              <li key={item.id}>
                <p className="px-3 pt-3 pb-1 text-sm font-semibold text-muted">{item.label}</p>
                <ul>
                  {item.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={`${linkClass} block`} onClick={closeAll}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            ),
          )}
          <li className="mt-2 flex gap-2 border-t border-line pt-3">
            {authLinks.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass} onClick={closeAll}>
                {link.label}
              </Link>
            ))}
          </li>
          {/* The sticky bar steps aside while the drawer is open, so the two doors live here instead. */}
          <li className="perforation mt-3 flex gap-2 pt-3" onClick={closeAll}>
            <TearTab kind="assessment" className="min-h-14" />
            <TearTab kind="courses" className="min-h-14" />
          </li>
        </ul>
      </nav>
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}>
      <path d="M5 7l5 6 5-6" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** Burger that curls into an X: the top bar's dash pattern changes, the icon turns -45deg. */
function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      data-open={open}
      className="menu-toggle size-6"
    >
      <path
        className="menu-toggle-path"
        d="M27 10 13 10C10.8 10 9 8.2 9 6 9 3.5 10.8 2 13 2 15.2 2 17 3.8 17 6L17 26C17 28.2 18.8 30 21 30 23.2 30 25 28.2 25 26 25 23.8 23.2 22 21 22L7 22"
      />
      <path d="M7 16 27 16" />
    </svg>
  );
}
