/**
 * Landing page copy. DRAFT in Kobi's first-person voice: not approved by Kobi and
 * must be reviewed before launch (CLAUDE.md: don't publish real content before
 * approval). The only factual claim used is 7 years of experience; everything else
 * describes how the product works.
 */

export type StudentStory = { id: string; name: string; dogName: string; quote: string };

export type CourseNotice = {
  /** Tier 1: the problem hook, in the owner's words. */
  hook: string;
  /** Tier 2: the course name. */
  name: string;
  /** Tier 3: what you get. */
  body: string;
  href: string;
};

export const homeContent = {
  hero: {
    titleStart: "הכלב שלך לא מקשיב? בוא נעשה",
    titleKey: "סדר",
    subtitle:
      "אני קובי, מאלף כלבים כבר 7 שנים. אפשר ללמוד את השיטה שלי בקורס אונליין, בקצב שלך, או לבקש ממני בדיקת התאמה אישית לאילוף.",
    signoff: "קובי, אלפא דוג",
    imageSrc: "/alpha-dog/kobi-crouching-with-malinois-graffiti-wall.jpeg",
    imageAlt: "קובי כורע ליד כלב רועה בלגי מול קיר גרפיטי צבעוני, ומחייך אליו",
    stamp: ["7", "שנות אילוף"] as [string, string],
  },
  freeNote: {
    title: "5 שיעורים",
    titleKey: "חינם",
    body: "נרשמים, בוחרים 5 שיעורים מתוך הקורסים ולומדים אותם בלי לשלם.",
    linkLabel: "איך זה עובד",
  },
  about: {
    title: "נעים להכיר, אני קובי.",
    paragraphs: [
      "אם הגעת לכאן, כנראה שהכלב מושך ברצועה, נובח על כל מי שעובר או קופץ על אורחים. זה מתיש, וזה בדיוק מה שאפשר לשנות.",
      "ריכזתי כאן את השיטה שלי כך שתוכל ללמוד אותה מהבית, שיעור אחרי שיעור. ואם אתה מעדיף שאסתכל על הכלב שלך באופן אישי, תשאיר פרטים בבדיקת ההתאמה והפנייה תגיע ישירות אליי.",
    ],
    signoff: "קובי",
    linkLabel: "על השיטה שלי",
    imageSrc: "/alpha-dog/kobi-hugging-dog-park-selfie.jpeg",
    imageAlt: "קובי מחבק את הכלב שלו בפארק ומביט למצלמה",
  },
  doors: {
    title: "שתי דרכים לעבוד איתי",
    assessment: {
      title: "שאסתכל על הכלב שלך",
      body: "ממלאים שאלון קצר על הכלב ועל מה שמפריע לכם. הפנייה מגיעה ישירות אליי, ואני בודק אם אילוף אישי מתאים לכם.",
    },
    courses: {
      title: "ללמוד בקצב שלך",
      body: "קורסי וידאו שבנויים שלב אחרי שלב. אפשר להתחיל ב־5 שיעורים חינם ולהמשיך מהטלפון או מהמחשב.",
    },
  },
  courses: {
    title: "הקורסים",
    allLabel: "לכל הקורסים",
    includedTitle: "בכל קורס",
    included: [
      "שיעורי וידאו מסודרים לפי שלבים",
      "לומדים מהטלפון או מהמחשב, מתי שנוח",
      "קבוצת וואטסאפ לתלמידים, שאני מלווה",
      "5 שיעורים לנסות חינם לפני שמחליטים",
    ],
  },
  stories: {
    title: "סיפורי תלמידים",
    linkLabel: "לכל הסיפורים",
  },
  closing: {
    title: "מאיפה מתחילים?",
    body: "לא בטוח מה מתאים לכלב שלך? תתחיל מבדיקת התאמה, או תציץ בקורסים ותבחר בעצמך.",
  },
} as const;

/**
 * Published courses shown on the home page. Only the puppy course is a confirmed
 * product line so far. TODO(S4): load published courses from the DB.
 */
export const homeCourses: CourseNotice[] = [
  {
    hook: "גור חדש בבית?",
    name: "קורס גורים",
    body: "טקסט זמני: מה לומדים, כמה שיעורים יש ולמי הקורס מתאים.",
    href: "/courses/puppy-training",
  },
];

/**
 * Approved stories only (docs/decisions.md #7). Empty until Kobi approves, so
 * the section stays hidden. TODO(S4): load published stories from the DB.
 */
export const approvedStories: StudentStory[] = [];
