import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "קורס גורים" };

export default function CoursesPuppyTrainingPage() {
  return (
    <ComingSoon title="קורס גורים" />
  );
}
