// src/app/(dashboard)/mentor/tasks/page.tsx
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";

export default async function MentorTasksPage() {
  const session = await getServerSession(authOptions);

  const sheets = await prisma.sheet.findMany({
    where: { visibility: "SQUAD", squad: { mentorId: session!.user.id } },
    include: { tasks: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Squad Tasks</h1>
          <p className="text-muted-foreground">Custom sheets you've created to target your squad's weaknesses.</p>
        </div>
        <Button asChild>
          <Link href="/mentor/tasks/new">
            <Plus className="mr-2 h-4 w-4" /> New Sheet
          </Link>
        </Button>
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
