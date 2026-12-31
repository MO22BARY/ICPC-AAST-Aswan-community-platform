// src/components/dashboard/TaskList.tsx
"use client";

import { Card } from "@/components/ui/card";
import { SheetProgress } from "@/components/data-display/sheet-progress";
import { EmptyState } from "@/components/feedback/empty-state";
import { COMMUNITY } from "@/config/community";
import { type WorkspaceSheet } from "@/types";

/**
 * The trainee's sheet cards. The problem list itself is intentionally NOT
 * shown here — solves are detected automatically (Codeforces sync / group
 * contest submissions) or marked by an admin, so trainees only see progress,
 * not ticks.
 */
export function TaskList({
  sheets,
  hasGroup,
  totalOnly,
}: {
  sheets: WorkspaceSheet[];
  hasGroup: boolean;
  /** The camp has started, so the sheets from before it pay the total XP only. */
  totalOnly: boolean;
}) {
  if (sheets.length === 0) {
    return (
      <EmptyState
        title={hasGroup ? "No sheets available yet." : "You are not in a training group yet."}
        hint={hasGroup ? undefined : "Your sheets show up here once a coach adds you to one."}
        className="rounded-lg border border-gray-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900"
      />
    );
  }

  const camp = sheets.filter((sheet) => sheet.camp);
  const past = sheets.filter((sheet) => !sheet.camp);
  // Until there are two seasons to tell apart, the sheets are just the sheets.
  const named = camp.length > 0 || totalOnly;

  return (
    <div className="space-y-6">
      {camp.length > 0 && <SheetGroup title={COMMUNITY.season.fullName} sheets={camp} />}
      {past.length > 0 && (
        <SheetGroup
          title={named ? COMMUNITY.season.previous : null}
          note={totalOnly ? `Solving these adds to your total XP, not to the ${COMMUNITY.season.name} board.` : undefined}
          sheets={past}
        />
      )}
    </div>
  );
}

function SheetGroup({ title, note, sheets }: { title: string | null; note?: string; sheets: WorkspaceSheet[] }) {
  return (
    <section className="space-y-3">
      {title && (
        <div className="scenery-heading">
          <h2 className="text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100">{title}</h2>
          {note && <p className="mt-0.5 text-xs text-gray-600 dark:text-gray-400">{note}</p>}
        </div>
      )}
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
    </section>
  );
}
