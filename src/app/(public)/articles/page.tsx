import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "מאמרים" };

export default function ArticlesPage() {
  return (
    <ComingSoon title="מאמרים" note="עדיין אין מאמרים שפורסמו." />
  );
}
