// src/app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ICPC AAST Aswan Community",
  description:
    "Competitive programming training hub for ICPC AAST Aswan — Level 1 and Level 2 groups with Codeforces-tracked progress.",
  // The community emblem the navbar and the footer already carry, now on the tab
  // too — on its own, without the dark plate, so it sits on the browser's own tab
  // colour. SVG for the browsers that render a vector favicon, the PNG for the ones
  // that only take a bitmap.
  icons: {
    icon: [
      { url: "/images/221-icon.svg", type: "image/svg+xml" },
      { url: "/images/221-icon.png", type: "image/png", sizes: "64x64" },
    ],
  },
  openGraph: {
    title: "ICPC AAST Aswan Community Platform",
    description:
      "Competitive programming training hub for ICPC AAST Aswan — Level 1 and Level 2 groups with Codeforces-tracked progress.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="cf-theme-dark dark" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
