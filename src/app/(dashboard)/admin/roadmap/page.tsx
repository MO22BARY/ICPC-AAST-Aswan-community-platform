// src/app/(dashboard)/admin/roadmap/page.tsx
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";

export default async function AdminRoadmapPage() {
  const sheets = await prisma.sheet.findMany({
    where: { visibility: "GLOBAL" },
    include: { tasks: true },
    orderBy: [{ level: "asc" }, { createdAt: "asc" }],
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Global Roadmap</h1>
          <p className="text-muted-foreground">Standardized problem sheets for each training level.</p>
        </div>
        <CreateSheetForm visibility="GLOBAL" triggerLabel="New Roadmap Sheet" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sheets.map((sheet) => (
          <Card key={sheet.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{sheet.title}</CardTitle>
                <Badge variant="secondary">Level {sheet.level}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{sheet.description}</p>
              <Badge variant="outline" className="mt-2">
                {sheet.tasks.length} tasks
              </Badge>
            </CardContent>
          </Card>
        ))}
        {sheets.length === 0 && <p className="text-sm text-muted-foreground">No global sheets created yet.</p>}
      </div>
    </div>
  );
}
