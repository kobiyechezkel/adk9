/** Kobi's admin areas, in menu order. Each becomes a real screen in a later sprint. */
export const adminSections = [
  { href: "/admin/leads", label: "פניות", soon: "כאן יופיעו הפניות מטופס בדיקת ההתאמה לאילוף, עם פרטי הכלב ומצב הטיפול." },
  { href: "/admin/courses", label: "קורסים", soon: "כאן תוכל ליצור קורסים ושיעורים, לשמור טיוטה ולפרסם." },
  { href: "/admin/students", label: "תלמידים", soon: "כאן יופיעו התלמידים, הקורסים שפתוחים להם וההתקדמות שלהם." },
  { href: "/admin/orders", label: "רכישות", soon: "כאן יופיעו הרכישות, הסכומים והמסמכים שנשלחו ללקוחות." },
  { href: "/admin/articles", label: "מאמרים", soon: "כאן תוכל לכתוב מאמרים, לשמור טיוטה ולפרסם." },
] as const;
