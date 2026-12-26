// src/app/layout.tsx
import type { Metadata } from "next";
import { Cinzel, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

// Served from this site, so no page waits for Google before it shows its first words.
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });
const serif = Cinzel({ subsets: ["latin"], variable: "--font-serif", preload: false });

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

const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("cf-theme");if(t!=="classic"&&t!=="dark"&&t!=="winter"&&t!=="arctic")return;var r=document.documentElement;r.classList.toggle("cf-theme-dark",t==="dark");r.classList.toggle("cf-theme-classic",t==="classic");r.classList.toggle("cf-theme-winter",t==="winter");r.classList.toggle("cf-theme-arctic",t==="arctic");if(t==="dark"||t==="arctic"){r.classList.add("dark");r.classList.remove("light");}else{r.classList.remove("dark");r.classList.add("light");}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable} ${serif.variable} cf-theme-winter light`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
