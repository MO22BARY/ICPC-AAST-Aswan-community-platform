// src/app/(dashboard)/admin/page.tsx
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, ShieldCheck, GraduationCap, ListChecks } from "lucide-react";
import { Role } from "@prisma/client";

export default async function AdminOverviewPage() {
  const [totalUsers, totalMentors, totalTrainees, totalSquads, totalGlobalSheets, totalSubmissions] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: Role.MENTOR } }),
      prisma.user.count({ where: { role: Role.TRAINEE } }),
      prisma.squad.count(),
      prisma.sheet.count({ where: { visibility: "GLOBAL" } }),
      prisma.submission.count(),
    ]);

  const stats = [
    { label: "Total Users", value: totalUsers, icon: Users },
    { label: "Mentors", value: totalMentors, icon: ShieldCheck },
    { label: "Trainees", value: totalTrainees, icon: GraduationCap },
    { label: "Squads", value: totalSquads, icon: Users },
    { label: "Global Sheets", value: totalGlobalSheets, icon: ListChecks },
    { label: "Total Solves Tracked", value: totalSubmissions, icon: ListChecks },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Overview</h1>
        <p className="text-muted-foreground">Community-wide statistics for ICPC AAST Aswan.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{stat.label}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
