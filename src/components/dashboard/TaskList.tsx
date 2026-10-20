// src/components/dashboard/TaskList.tsx
"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SheetProgress } from "@/components/data-display/sheet-progress";
import { EmptyState } from "@/components/feedback/empty-state";
import { CheckCircle2, Circle, ExternalLink, RefreshCw } from "lucide-react";
import type { WorkspaceSheet } from "@/context/WorkspaceContext";
import { cn } from "@/lib/utils";

export function TaskList({ sheets, onToggle }: { sheets: WorkspaceSheet[]; onToggle?: (taskId: string, sheetId: string) => void }) {
  if (sheets.length === 0) {
    return <EmptyState title="No sheets available yet." className="p-4 text-left font-normal" />;
  }

  return (
    <div className="space-y-6">
      {sheets.map((sheet) => {
        const completed = sheet.tasks.filter((t) => t.isCompleted).length;

        return (
          <Card
            key={sheet.id}
            className="border-slate-200 bg-[#fffdf9] shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <SheetProgress
                    title={sheet.title}
                    level={sheet.level}
                    solved={completed}
                    total={sheet.tasks.length}
                    xpEarned={sheet.xpEarned}
                  />
                </div>
                {sheet.sheetUrl && (
                  <a
                    href={sheet.sheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open this sheet on Codeforces"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-purple-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-colors hover:-translate-y-0.5 hover:bg-purple-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Sheet on Codeforces ↗</span>
                  </a>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {sheet.tasks.map((task) => {
                // Codeforces tasks are auto-tracked: isCompleted comes straight from a
                // real synced AC submission, so there's nothing to click here — solving
                // it on Codeforces (then re-syncing the handle) is what marks it done.
                const isLocked = task.autoTracked && !task.isCompleted;
                return (
                  <motion.div
                    key={task.id}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md border text-left text-sm transition-colors",
                      task.isCompleted
                        ? "bg-emerald-50 dark:bg-emerald-950/30"
                        : task.autoTracked
                        ? "cursor-default opacity-80"
                        : "hover:bg-accent",
                    )}
                  >
                    <motion.button
                      type="button"
                      onClick={() => !task.autoTracked && onToggle?.(task.id, sheet.id)}
                      disabled={task.autoTracked}
                      title={
                        task.autoTracked
                          ? task.isCompleted
                            ? "Solved on Codeforces — auto-detected from your synced submissions"
                            : "Solve this on Codeforces, then it will be marked done automatically once your handle re-syncs"
                          : undefined
                      }
                      whileTap={task.autoTracked ? undefined : { scale: 0.98 }}
                      className="flex min-w-0 flex-1 items-center gap-2 p-3 text-left"
                    >
                      {task.isCompleted ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      ) : isLocked ? (
                        <RefreshCw className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground" />
                      )}
                      {task.title}
                      {task.rating && <Badge variant="outline">{task.rating}</Badge>}
                      {task.autoTracked && (
                        <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">
                          Auto-synced from Codeforces
                        </Badge>
                      )}
                    </motion.button>
                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      className="mr-3 h-7 w-7 shrink-0 rounded-sm text-muted-foreground hover:bg-transparent hover:text-primary"
                    >
                      <a
                        href={task.problemUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        aria-label={`Open ${task.title}`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                  </motion.div>
                );
              })}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
