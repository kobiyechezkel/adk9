import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "מסלולי מנוי" };

export default function PlansPage() {
  return (
    <ComingSoon title="מסלולי מנוי" />
  );
}
