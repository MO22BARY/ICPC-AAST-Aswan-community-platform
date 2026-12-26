// src/app/(dashboard)/trainee/roadmap/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isTrainee } from "@/lib/roles";
import { WorkspaceTasksView } from "@/components/workspace/WorkspaceTasksView";
import { pageTitle } from "@/config/community";

export const metadata = {
  title: pageTitle("Training Sheets"),
  description: "Problem sheets for your level. Solve them on Codeforces and your XP syncs automatically.",
};

export const dynamic = "force-dynamic";

export default async function TraineeSheetsPage() {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");

  // Middleware lets staff through /trainee, but the sheets belong to the people
  // who train, so a staff account with no group is sent back to his dashboard.
  const viewer = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, squadId: true },
  });
  if (!viewer || !isTrainee(viewer)) redirect("/trainee");

  return <WorkspaceTasksView />;
}
