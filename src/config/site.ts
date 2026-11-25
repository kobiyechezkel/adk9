/**
 * Site-wide config: name, launch package, contact details and the public nav.
 * Contact details are null until Kobi provides them (docs/decisions.md #3).
 */

export type Launch = "puppy" | "full";

export const siteConfig = {
  name: "אלפא דוג",
  launch: "full" as Launch,
  contact: {
    phone: null as string | null,
    email: null as string | null,
    businessName: null as string | null,
  },
} as const;

export type NavLink = { label: string; href: string };
export type NavItem =
  | ({ kind: "link" } & NavLink)
  | { kind: "group"; id: string; label: string; links: NavLink[] };

export type NavOptions = {
  /** At least one article is published. */
  hasArticles: boolean;
  /** At least one approved student story is published. */
  hasStories: boolean;
  launch: Launch;
};

/** Primary call to action, shown in the header, hero and closing band. */
export const primaryCta: NavLink = { label: "לבדיקת התאמה לאילוף", href: "/training-assessment" };
export const coursesCta: NavLink = { label: "לצפייה בקורסים", href: "/courses" };

export const authLinks = {
  register: { label: "הרשמה", href: "/register" },
  login: { label: "התחברות", href: "/login" },
} satisfies Record<string, NavLink>;

/** Public nav in the order set by the plan (Sprint 2). */
export function getNavItems({ hasArticles, hasStories, launch }: NavOptions): NavItem[] {
  const items: (NavItem | false)[] = [
    {
      kind: "group",
      id: "about",
      label: "אודות",
      links: [
        { label: "אודות קובי", href: "/about" },
        { label: "השיטה", href: "/about#method" },
      ],
    },
    hasArticles && { kind: "link", label: "מאמרים", href: "/articles" },
    {
      kind: "group",
      id: "free",
      label: "התנסות חינם",
      links: [
        { label: "איך זה עובד", href: "/free" },
        { label: "בחירת שיעורים", href: "/free#lessons" },
      ],
    },
    hasStories && { kind: "link", label: "סיפורי תלמידים", href: "/student-stories" },
    {
      kind: "group",
      id: "courses",
      label: "קורסים ותוכניות",
      links: [
        { label: "כל הקורסים", href: "/courses" },
        { label: "קורס גורים", href: "/courses/puppy-training" },
        ...(launch === "full" ? [{ label: "מסלולי מנוי", href: "/plans" }] : []),
      ],
    },
    { kind: "link", label: "צור קשר", href: "/contact" },
  ];
  return items.filter((item): item is NavItem => item !== false);
}

export const footerLinks: NavLink[] = [
  { label: "צור קשר", href: "/contact" },
  { label: "מדיניות פרטיות", href: "/privacy" },
  { label: "תנאי שימוש", href: "/terms" },
];

/**
 * Content flags. No CMS until Sprint 4, so nothing is published yet.
 * TODO(S4): replace with queries for published articles / approved stories.
 */
export async function getPublishedContentFlags() {
  return { hasArticles: false, hasStories: false };
}
