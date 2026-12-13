import type { Metadata } from "next";
import { Assistant, Karantina } from "next/font/google";
import "./globals.css";
import { metadataBaseUrl } from "@/lib/site-url";

const assistant = Assistant({
  variable: "--font-assistant",
  subsets: ["hebrew", "latin"],
});

/** Display face: condensed Hebrew poster lettering, used for headings only. */
const karantina = Karantina({
  variable: "--font-karantina",
  weight: ["700"],
  subsets: ["hebrew", "latin"],
});

// Canonical and Open Graph URLs. Unset (today), they are left out; set on Netlify at launch (Sprint 10).
const metadataBase = metadataBaseUrl();

export const metadata: Metadata = {
  ...(metadataBase && { metadataBase }),
  title: {
    default: "אלפא דוג",
    template: "%s | אלפא דוג",
  },
  description: "קורסי אילוף כלבים אונליין עם קובי",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="he" dir="rtl" className={`${assistant.variable} ${karantina.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-contrast"
        >
          דילוג לתוכן הראשי
        </a>
        {children}
      </body>
    </html>
  );
}
