// src/components/dashboard/TaskList.tsx
"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Circle, ExternalLink } from "lucide-react";
import type { WorkspaceSheet } from "@/context/WorkspaceContext";
import { cn } from "@/lib/utils";

export function TaskList({ sheets, onToggle }: { sheets: WorkspaceSheet[]; onToggle?: (taskId: string, sheetId: string) => void }) {
  if (sheets.length === 0) {
    return <p className="text-sm text-muted-foreground">No sheets available yet.</p>;
  }

  return (
    <div className="space-y-6">
      {sheets.map((sheet) => {
        const completed = sheet.tasks.filter((t) => t.isCompleted).length;
        const percent = sheet.tasks.length > 0 ? Math.round((completed / sheet.tasks.length) * 100) : 0;

        return (
          <Card key={sheet.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{sheet.title}</CardTitle>
                <span className="text-sm text-muted-foreground">
                  {completed}/{sheet.tasks.length}
                </span>
              </div>
              <Progress value={percent} />
            </CardHeader>
            <CardContent className="space-y-2">
              {sheet.tasks.map((task) => (
                <motion.button
                  key={task.id}
                  onClick={() => onToggle?.(task.id, sheet.id)}
                  whileTap={{ scale: 0.98 }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md border p-3 text-left text-sm transition-colors",
                    task.isCompleted ? "bg-emerald-50 dark:bg-emerald-950/30" : "hover:bg-accent"
                  )}
                >
                  <span className="flex items-center gap-2">
                    {task.isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground" />
                    )}
                    {task.title}
                    {task.rating && <Badge variant="outline">{task.rating}</Badge>}
                  </span>
                  <a
                    href={task.problemUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-muted-foreground hover:text-primary"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </motion.button>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
