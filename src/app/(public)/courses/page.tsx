import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "קורסים ותוכניות" };

export default function CoursesPage() {
  return (
    <ComingSoon title="קורסים ותוכניות" />
  );
}
