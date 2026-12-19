// src/app/(dashboard)/contests/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { ContestsHubClient } from "@/components/contests/ContestsHubClient";

export const metadata = {
  title: "Community Contests | ICPC AAST Aswan",
  description: "Join live gym-style Codeforces rounds with dynamic decaying problem points and live standings.",
};

export const dynamic = "force-dynamic";

export default async function ContestsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login?callbackUrl=%2Fcontests");

  return <ContestsHubClient />;
}
