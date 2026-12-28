// src/app/page.tsx
import type { Metadata } from "next";
import { CodeforcesApp } from "@/components/codeforces/CodeforcesApp";

// Written out, not "./": when Vercel makes this page again it knows it as /index.
export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function HomePage() {
  return <CodeforcesApp />;
}
