// src/components/dashboard/TaskList.tsx
"use client";

import { Card, CardHeader } from "@/components/ui/card";
import { SheetProgress, SheetProgressBar } from "@/components/data-display/sheet-progress";
import { EmptyState } from "@/components/feedback/empty-state";
import type { WorkspaceSheet } from "@/context/WorkspaceContext";

/**
 * The trainee's sheet cards. The problem list itself is intentionally NOT
 * shown here — solves are detected automatically (Codeforces sync / group
 * contest submissions) or marked by an admin, so trainees only see progress,
 * not ticks.
 */
export function TaskList({ sheets, hasGroup }: { sheets: WorkspaceSheet[]; hasGroup: boolean }) {
  if (sheets.length === 0) {
    return (
      <EmptyState
        title={hasGroup ? "No sheets available yet." : "You are not in a training group yet."}
        hint={hasGroup ? undefined : "Your sheets show up here once a coach adds you to one."}
        className="rounded-lg border border-gray-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      />
    );
  }

  return (
    <div className="space-y-6">
      {sheets.map((sheet) => {
        const completed = sheet.tasks.filter((t) => t.isCompleted).length;

        return (
          <Card key={sheet.id} className="overflow-hidden">
            <CardHeader className="pb-4">
              <SheetProgress
                title={sheet.title}
                level={sheet.level}
                solved={completed}
                total={sheet.tasks.length}
                xpEarned={sheet.xpEarned}
                sheetUrl={sheet.sheetUrl}
              />
            </CardHeader>
            <SheetProgressBar solved={completed} total={sheet.tasks.length} title={sheet.title} />
          </Card>
        );
      })}
    </div>
  );
}
