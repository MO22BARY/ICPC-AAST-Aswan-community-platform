// src/app/layout.tsx
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const inter = Inter({ subsets: ["latin"] });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ICPC AAST Aswan Community Platform",
  description:
    "Competitive programming training hub for ICPC AAST Aswan — Beginners, Level 0.5, and Intermediate groups with Codeforces-tracked progress.",
  openGraph: {
    title: "ICPC AAST Aswan Community Platform",
    description:
      "Competitive programming training hub for ICPC AAST Aswan — Beginners, Level 0.5, and Intermediate groups with Codeforces-tracked progress.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
