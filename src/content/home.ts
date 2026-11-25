/**
 * Landing page copy. PLACEHOLDER text: not approved by Kobi and must be replaced
 * before launch (CLAUDE.md: don't publish real content before approval).
 */

export type StudentStory = { id: string; name: string; dogName: string; quote: string };

export const homeContent = {
  hero: {
    title: "אילוף כלבים אונליין עם קובי",
    subtitle: "טקסט זמני: משפט קצר על השיטה ועל מה שהכלב והבעלים מקבלים מהקורס.",
    imageLabel: "תמונה זמנית: קובי עם כלב",
  },
  about: {
    title: "נעים להכיר, קובי",
    body: "טקסט זמני: כמה משפטים על קובי, הניסיון שלו ועל השיטה שמאחורי הקורסים.",
    linkLabel: "על השיטה",
    imageLabel: "תמונה זמנית: קובי",
  },
  puppyCourse: {
    title: "קורס גורים",
    body: "טקסט זמני: למי הקורס מתאים, מה לומדים ואיך הוא בנוי.",
    linkLabel: "לפרטי קורס הגורים",
    imageLabel: "תמונה זמנית: גור בשיעור",
  },
  stories: {
    title: "סיפורי תלמידים",
    linkLabel: "לכל הסיפורים",
  },
  closing: {
    title: "מוכנים להתחיל?",
    body: "טקסט זמני: הזמנה לבדיקת התאמה או לצפייה בקורסים.",
  },
} as const;

/**
 * Approved stories only (docs/decisions.md #7). Empty until Kobi approves, so
 * the section stays hidden. TODO(S4): load published stories from the DB.
 */
export const approvedStories: StudentStory[] = [];
