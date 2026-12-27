// The page below runs in the browser, and only a server file can name the tab.
import type { ReactNode } from "react";
import { pageTitle } from "@/config/community";

// The same page as /login, so search engines are sent to that one.
export const metadata = { title: pageTitle("Enter"), alternates: { canonical: "/login" } };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
