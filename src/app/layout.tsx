// src/app/layout.tsx
import type { Metadata } from "next";
import { Cinzel, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { COMMUNITY } from "@/config/community";

// Served from this site, so no page waits for Google before it shows its first words.
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", preload: false });
const serif = Cinzel({ subsets: ["latin"], variable: "--font-serif", preload: false });

// A link preview needs whole addresses: the one Vercel gives the site, or NEXTAUTH_URL on another host.
const siteAddress = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.NEXTAUTH_URL;

export const metadata: Metadata = {
  metadataBase: siteAddress
    ? new URL(siteAddress.startsWith("http") ? siteAddress : `https://${siteAddress}`)
    : undefined,
  title: COMMUNITY.fullName,
  description: COMMUNITY.description,
  // The community emblem the navbar and the footer already carry, now on the tab
  // too — on its own, without the dark plate, so it sits on the browser's own tab
  // colour. SVG for the browsers that render a vector favicon, the PNG for the ones
  // that only take a bitmap.
  icons: {
    icon: [
      ...(COMMUNITY.iconSvg ? [{ url: COMMUNITY.iconSvg, type: "image/svg+xml" }] : []),
      { url: COMMUNITY.iconPng, type: "image/png", sizes: "64x64" },
    ],
  },
  // What a shared link shows. No title or description here, so every page sends its own.
  openGraph: {
    type: "website",
    siteName: COMMUNITY.fullName,
    url: "./",
    images: [{ url: COMMUNITY.shareImage, alt: COMMUNITY.fullName }],
  },
  twitter: { card: "summary" },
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
