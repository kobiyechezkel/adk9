import type { Metadata } from "next";
import { AdminStub, sectionFor } from "../admin-stub";

export const metadata: Metadata = { title: "מאמרים | ניהול", robots: { index: false } };

export default function Page() {
  return <AdminStub section={sectionFor("/admin/articles")} />;
}
