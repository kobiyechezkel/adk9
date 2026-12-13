/** Kobi's admin areas, in menu order. `soon` marks an area still waiting for its sprint; `hint` describes a built one. */
export type AdminSection = { href: string; label: string; soon?: string; hint?: string };

export const adminSections: AdminSection[] = [
  { href: "/admin/leads", label: "פניות", soon: "כאן יופיעו הפניות מטופס בדיקת ההתאמה לאילוף, עם פרטי הכלב ומצב הטיפול." },
  { href: "/admin/courses", label: "קורסים", hint: "יצירה, עריכה ופרסום של קורסים ושיעורים" },
  { href: "/admin/students", label: "תלמידים", soon: "כאן יופיעו התלמידים, הקורסים שפתוחים להם וההתקדמות שלהם." },
  { href: "/admin/orders", label: "רכישות", soon: "כאן יופיעו הרכישות, הסכומים והמסמכים שנשלחו ללקוחות." },
  { href: "/admin/articles", label: "מאמרים", soon: "כאן תוכל לכתוב מאמרים, לשמור טיוטה ולפרסם." },
];
