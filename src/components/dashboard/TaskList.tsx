// src/components/dashboard/TaskList.tsx
"use client";

import { Card } from "@/components/ui/card";
import { SheetProgress } from "@/components/data-display/sheet-progress";
import { EmptyState } from "@/components/feedback/empty-state";
import { type WorkspaceSheet } from "@/types";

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
    <div className="space-y-3">
      {sheets.map((sheet) => (
        <Card key={sheet.id} className="p-4 sm:p-5">
          <SheetProgress
            title={sheet.title}
            level={sheet.level}
            solved={sheet.tasks.filter((t) => t.isCompleted).length}
            total={sheet.tasks.length}
            xpEarned={sheet.xpEarned}
            sheetUrl={sheet.sheetUrl}
          />
        </Card>
      ))}
    </div>
  );
}
