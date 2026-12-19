// src/app/(dashboard)/duels/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { DuelsArenaClient } from "@/components/duels/DuelsArenaClient";

export const metadata = {
  title: "1v1 Codeforces Duels | ICPC AAST Aswan",
  description: "Challenge teammates to Quick Sprint or Lockout 1v1 Codeforces duels judged live by Codeforces.",
};

export const dynamic = "force-dynamic";

export default async function DuelsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  return <DuelsArenaClient />;
}
