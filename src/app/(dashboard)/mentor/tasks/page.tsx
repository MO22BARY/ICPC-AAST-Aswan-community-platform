// src/app/(dashboard)/mentor/tasks/page.tsx
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";

export default async function MentorTasksPage() {
  const session = await getServerSession(authOptions);

  const [sheets, mySquads] = await Promise.all([
    prisma.sheet.findMany({
      where: { visibility: "SQUAD", squad: { mentorId: session!.user.id } },
      include: { tasks: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.squad.findMany({ where: { mentorId: session!.user.id }, select: { id: true, name: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Squad Tasks</h1>
          <p className="text-muted-foreground">Custom sheets you&apos;ve created to target your squad&apos;s weaknesses.</p>
        </div>
        {mySquads.length > 0 ? (
          <CreateSheetForm
            visibility="SQUAD"
            squadId={mySquads.length === 1 ? mySquads[0].id : undefined}
            squadOptions={mySquads.length > 1 ? mySquads : undefined}
          />
        ) : (
          <p className="text-sm text-muted-foreground">You need a squad assigned before creating sheets.</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {sheets.map((sheet) => (
          <Card key={sheet.id}>
            <CardHeader>
              <CardTitle className="text-base">{sheet.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{sheet.description}</p>
              <Badge variant="secondary" className="mt-2">
                {sheet.tasks.length} tasks
              </Badge>
            </CardContent>
          </Card>
        ))}

        {sheets.length === 0 && (
          <p className="text-sm text-muted-foreground">No squad sheets created yet.</p>
        )}
      </div>
    </div>
  );
}
