// src/components/dashboard/AdminSheetsManager.tsx
"use client";

import React, { useState } from "react";
import { CreateSheetForm } from "@/components/dashboard/CreateSheetForm";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileSpreadsheet,
  ExternalLink,
  BookOpen,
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
    <div className="space-y-3 font-sans">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
            Curriculum Sheets ({sheets.length})
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <CreateSheetForm visibility="GLOBAL" triggerLabel="+ Global Sheet" />
          <CreateSheetForm
            visibility="SQUAD"
            squadOptions={squadOptions}
            triggerLabel="+ Group Sheet"
          />
        </div>
      </div>

      {/* Sheets Listing */}
      {sheets.length === 0 ? (
        <Card className="p-6 text-center bg-white dark:bg-zinc-900 border-dashed border-gray-300 dark:border-zinc-800">
          <FileSpreadsheet className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-xs text-muted-foreground mb-3">No curriculum sheets created yet.</p>
          <CreateSheetForm visibility="GLOBAL" triggerLabel="+ Create Global Sheet" />
        </Card>
      ) : (
        <div className="space-y-2">
          {sheets.map((sheet) => {
            const isExpanded = expandedSheetId === sheet.id;
            const taskCount = sheet.tasks?.length || 0;
            const isGlobal = sheet.visibility === "GLOBAL";

            return (
              <div
                key={sheet.id}
                className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs overflow-hidden"
              >
                {/* Header row */}
                <div
                  onClick={() => toggleExpand(sheet.id)}
                  className="p-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-gray-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BookOpen className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100 truncate">
                      {sheet.title}
                    </span>
                    {isGlobal ? (
                      <Badge variant="outline" className="text-[10px] font-mono border-purple-300 text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 shrink-0">
                        Level {sheet.level ?? 1}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] font-mono border-amber-300 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 shrink-0">
                        {sheet.squad?.name || "Group"}
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs shrink-0 font-mono text-gray-500">
                    <span>{taskCount} problems</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </div>
                </div>

                {/* Expanded Problems */}
                {isExpanded && (
                  <div className="border-t border-gray-100 dark:border-zinc-800 p-3 bg-gray-50/40 dark:bg-zinc-900/60 space-y-2">
                    {taskCount === 0 ? (
                      <p className="text-xs text-muted-foreground italic py-1">
                        No problems assigned to this sheet yet.
                      </p>
                    ) : (
                      <div className="grid gap-1.5">
                        {sheet.tasks?.map((task, idx) => (
                          <div
                            key={task.id || idx}
                            className="flex items-center justify-between gap-2 p-2 rounded border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-gray-400 text-[11px] w-4">
                                {idx + 1}.
                              </span>
                              <span className="font-semibold text-gray-900 dark:text-gray-100 truncate">
                                {task.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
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
                                <span>CF</span>
                                <ExternalLink className="w-2.5 h-2.5" />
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
