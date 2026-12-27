// The page below runs in the browser, and only a server file can name the tab.
import type { ReactNode } from "react";
import { pageTitle } from "@/config/community";

export const metadata = { title: pageTitle("Registration") };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
