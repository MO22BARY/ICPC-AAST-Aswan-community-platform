// src/app/(dashboard)/duels/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { DuelsArenaClient } from "@/components/duels/DuelsArenaClient";
import { pageTitle } from "@/config/community";

export const metadata = {
  title: pageTitle("Codeforces Duels"),
  description: "Challenge teammates to ICPC, Lockout, Sprint or Freestyle duels, alone or in teams, judged live by Codeforces.",
};

export const dynamic = "force-dynamic";

/** `?team=` opens a team duel, which is what its host shares. */
export default async function DuelsPage({ searchParams }: { searchParams: Promise<{ team?: string | string[] }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  const { team } = await searchParams;
  return <DuelsArenaClient teamDuelId={typeof team === "string" ? team : null} />;
}
