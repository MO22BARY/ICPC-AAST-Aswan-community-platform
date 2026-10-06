// src/components/dashboard/AdminSheetsManager.tsx
"use client";

import React, { useState } from "react";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FileSpreadsheet,
  ExternalLink,
  Plus,
  BookOpen,
  Code2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export interface SheetTask {
  id: string;
  title: string;
  problemUrl: string;
  platform: string;
  rating?: number | null;
}

export interface SheetRecord {
  id: string;
  title: string;
  description?: string | null;
  visibility: "GLOBAL" | "SQUAD";
  level?: number | null;
  squadId?: string | null;
  squad?: { id: string; name: string } | null;
  tasks?: SheetTask[];
  createdAt?: string | Date;
}

interface AdminSheetsManagerProps {
  initialSheets: SheetRecord[];
  squadOptions: { id: string; name: string; description: string | null; memberCount: number }[];
}

export function AdminSheetsManager({ initialSheets, squadOptions }: AdminSheetsManagerProps) {
  const [sheets] = useState<SheetRecord[]>(initialSheets);
  const [expandedSheetId, setExpandedSheetId] = useState<string | null>(
    initialSheets.length > 0 ? initialSheets[0].id : null
  );

  const toggleExpand = (id: string) => {
    setExpandedSheetId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Sheets Control Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900/40">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded bg-purple-600 text-white shadow-xs">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100">
              Curriculum Problem Sheets &amp; Roadmaps
            </h2>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              Manage level-based and squad-specific problem sheets. Solving problems on Codeforces automatically awards trainee XP.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CreateSheetForm visibility="GLOBAL" triggerLabel="+ New Global Sheet" />
          <CreateSheetForm
            visibility="SQUAD"
            squadOptions={squadOptions}
            triggerLabel="+ New Group Sheet"
          />
        </div>
      </div>

      {/* Sheets Listing */}
      {sheets.length === 0 ? (
        <Card className="p-8 text-center bg-white dark:bg-zinc-900 border-dashed border-gray-300 dark:border-zinc-800">
          <FileSpreadsheet className="w-10 h-10 text-gray-400 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200">No Problem Sheets Configured Yet</h3>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            Create your first curriculum sheet to start assigning Codeforces problems to trainees.
          </p>
          <CreateSheetForm visibility="GLOBAL" triggerLabel="Create Global Level 1 Sheet" />
        </Card>
      ) : (
        <div className="space-y-4">
          {sheets.map((sheet) => {
            const isExpanded = expandedSheetId === sheet.id;
            const taskCount = sheet.tasks?.length || 0;
            const isGlobal = sheet.visibility === "GLOBAL";

            return (
              <div
                key={sheet.id}
                className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden transition-all"
              >
                {/* Header row */}
                <div
                  onClick={() => toggleExpand(sheet.id)}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="p-2 rounded bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300">
                      <BookOpen className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-gray-900 dark:text-gray-100">
                          {sheet.title}
                        </span>
                        {isGlobal ? (
                          <Badge variant="outline" className="text-[10px] font-mono border-purple-300 text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40">
                            Global: Level {sheet.level ?? 1}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] font-mono border-amber-300 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40">
                            Cohort: {sheet.squad?.name || "Target Group"}
                          </Badge>
                        )}
                      </div>
                      {sheet.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                          {sheet.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs shrink-0">
                    <span className="font-mono text-gray-600 dark:text-gray-400 font-semibold">
                      {taskCount} {taskCount === 1 ? "problem" : "problems"}
                    </span>
                    <button
                      type="button"
                      className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Problem Tasks */}
                {isExpanded && (
                  <div className="border-t border-gray-100 dark:border-zinc-800 p-4 bg-gray-50/40 dark:bg-zinc-900/60 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold uppercase tracking-wider text-gray-500 font-mono text-[11px]">
                        Problems Assigned to this Sheet
                      </span>
                    </div>

                    {taskCount === 0 ? (
                      <p className="text-xs text-muted-foreground italic py-2">
                        No individual problems added yet.
                      </p>
                    ) : (
                      <div className="grid gap-2">
                        {sheet.tasks?.map((task, idx) => (
                          <div
                            key={task.id || idx}
                            className="flex items-center justify-between gap-3 p-2.5 rounded border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold text-gray-400 text-[11px] w-5">
                                #{idx + 1}
                              </span>
                              <span className="font-semibold text-gray-900 dark:text-gray-100 truncate">
                                {task.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <Badge variant="outline" className="text-[10px] font-mono">
                                {task.platform}
                              </Badge>

                              {task.rating && (
                                <Badge variant="secondary" className="text-[10px] font-mono font-bold">
                                  ★ {task.rating}
                                </Badge>
                              )}

                              <a
                                href={task.problemUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex items-center gap-1 text-blue-600 dark:text-sky-400 hover:underline font-mono text-[11px]"
                              >
                                <span>Problem</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
