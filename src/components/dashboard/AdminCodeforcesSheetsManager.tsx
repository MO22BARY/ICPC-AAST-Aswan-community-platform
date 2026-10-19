// src/components/dashboard/AdminCodeforcesSheetsManager.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Plus,
  ExternalLink,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";
import { type SheetTask } from "@/types";

export interface CodeforcesTaskInput {
  title: string;
  problemUrl: string;
  rating?: number;
}

export interface SheetRecord {
  id: string;
  title: string;
  description?: string | null;
  sheetUrl?: string | null;
  visibility: "GLOBAL" | "SQUAD";
  level?: number | null;
  squadId?: string | null;
  squad?: { id: string; name: string } | null;
  tasks?: SheetTask[];
}

interface AdminCodeforcesSheetsManagerProps {
  initialSheets: SheetRecord[];
  squadOptions: { id: string; name: string }[];
}

export function extractCodeforcesSheetUrl(sheet: SheetRecord): string | null {
  if (sheet.sheetUrl) return sheet.sheetUrl;
  if (sheet.description) {
    const match = sheet.description.match(/https?:\/\/(www\.)?codeforces\.com\/[^\s\]\)\>]+/i);
    if (match) return match[0];
  }
  // Fallback for default sheets if they contain CF
  if (sheet.title.toLowerCase().includes("sheet #1") || sheet.title.toLowerCase().includes("sheet 1")) {
    return "https://codeforces.com/group/MWSDmqGsZm/contest/219158";
  }
  if (sheet.title.toLowerCase().includes("sheet #2") || sheet.title.toLowerCase().includes("sheet 2")) {
    return "https://codeforces.com/group/MWSDmqGsZm/contest/219432";
  }
  return null;
}

export function AdminCodeforcesSheetsManager({
  initialSheets,
  squadOptions,
}: AdminCodeforcesSheetsManagerProps) {
  const router = useRouter();
  const [sheets, setSheets] = useState<SheetRecord[]>(initialSheets);
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);

  const [expandedSheetId, setExpandedSheetId] = useState<string | null>(
    initialSheets.length > 0 ? initialSheets[0].id : null
  );

  // New Sheet form state
  const [title, setTitle] = useState("");
  const [sheetUrl, setSheetUrl] = useState("https://codeforces.com/group/MWSDmqGsZm/contest/219158");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"GLOBAL" | "SQUAD">("GLOBAL");
  const [level, setLevel] = useState<number>(0);
  const [squadId, setSquadId] = useState<string>(squadOptions[0]?.id || "");
  const [showOptionalProblems, setShowOptionalProblems] = useState(false);
  const [problems, setProblems] = useState<CodeforcesTaskInput[]>([
    {
      title: "Watermelon",
      problemUrl: "https://codeforces.com/problemset/problem/4/A",
      rating: 800,
    },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedSheetId((prev) => (prev === id ? null : id));
  };

  const handleAddProblemRow = () => {
    setProblems((prev) => [
      ...prev,
      {
        title: "",
        problemUrl: "https://codeforces.com/problemset/problem/",
        rating: 800,
      },
    ]);
  };

  const handleRemoveProblemRow = (index: number) => {
    setProblems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleProblemChange = (
    index: number,
    field: keyof CodeforcesTaskInput,
    val: any
  ) => {
    setProblems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };

      // Auto-populate title if Codeforces problem URL pasted
      if (field === "problemUrl" && typeof val === "string") {
        const match =
          val.match(/problemset\/problem\/(\d+)\/([A-Za-z0-9]+)/i) ||
          val.match(/contest\/(\d+)\/problem\/([A-Za-z0-9]+)/i);
        if (match && !updated[index].title) {
          updated[index].title = `CF ${match[1]}${match[2].toUpperCase()}`;
        }
      }

      return updated;
    });
  };

  const handleCreateSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (!sheetUrl.trim()) {
      alert("Please enter the Codeforces sheet URL (e.g. https://codeforces.com/group/.../contest/...)");
      return;
    }

    setIsSubmitting(true);
    try {
      // Optional valid problem tasks
      const validProblems = showOptionalProblems
        ? problems.filter((p) => p.title.trim() && p.problemUrl.trim())
        : [];

      const cleanSheetUrl = sheetUrl.trim();
      const combinedDescription = description.trim()
        ? `${description.trim()}\n\nCodeforces Sheet: ${cleanSheetUrl}`
        : `Codeforces Sheet: ${cleanSheetUrl}`;

      const payload: any = {
        title: title.trim(),
        description: combinedDescription,
        visibility,
        tasks: validProblems.map((p) => ({
          title: p.title.trim(),
          problemUrl: p.problemUrl.trim(),
          platform: "CODEFORCES",
          rating: p.rating ? Number(p.rating) : undefined,
        })),
      };

      if (visibility === "GLOBAL") {
        payload.level = Math.max(1, level === 0 ? 1 : level);
      } else {
        payload.squadId = squadId;
      }

      const res = await fetch("/api/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error?.title?._errors?.[0] || data.error || "Failed to create sheet.");
        setIsSubmitting(false);
        return;
      }

      const newSheet: SheetRecord = {
        id: data.sheet.id,
        title: data.sheet.title,
        description: data.sheet.description,
        sheetUrl: cleanSheetUrl,
        visibility: data.sheet.visibility,
        level: data.sheet.level,
        squadId: data.sheet.squadId,
        squad: squadOptions.find((s) => s.id === data.sheet.squadId) || null,
        tasks:
          data.sheet.tasks?.map((t: any) => ({
            id: t.id,
            title: t.title,
            problemUrl: t.problemUrl,
            platform: t.platform,
            rating: t.rating,
          })) ||
          validProblems.map((p, idx) => ({
            id: `task_${idx}`,
            title: p.title,
            problemUrl: p.problemUrl,
            platform: "CODEFORCES",
            rating: p.rating,
          })),
      };

      setSheets((prev) => [newSheet, ...prev]);
      setExpandedSheetId(newSheet.id);
      setIsCreatingSheet(false);
      setTitle("");
      setSheetUrl("https://codeforces.com/group/MWSDmqGsZm/contest/219158");
      setDescription("");
      setShowOptionalProblems(false);

      // Force Next.js server components to re-fetch freshly updated data
      router.refresh();

      setFeedback(`Sheet "${newSheet.title}" created with direct Codeforces link! Synced live to database.`);
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error creating sheet.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const [deletingSheetId, setDeletingSheetId] = useState<string | null>(null);

  const handleDeleteSheet = async (sheetId: string, sheetTitle: string) => {
    if (!confirm(`Are you sure you want to remove the sheet "${sheetTitle}"? This will unassign it from all trainees.`)) {
      return;
    }

    setDeletingSheetId(sheetId);
    try {
      const res = await fetch(`/api/sheets/${sheetId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Failed to remove sheet.");
        return;
      }

      setSheets((prev) => prev.filter((s) => s.id !== sheetId));
      if (expandedSheetId === sheetId) {
        setExpandedSheetId(null);
      }

      // Force Next.js server components to re-fetch freshly updated data
      router.refresh();

      setFeedback(`Sheet "${sheetTitle}" has been removed and database synced.`);
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error deleting sheet.");
    } finally {
      setDeletingSheetId(null);
    }
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Top Bar */}
      <SectionHeader
        icon={FileSpreadsheet}
        title={`Codeforces Problem Sheets (${sheets.length})`}
        actions={
          !isCreatingSheet && (
            <Button
              variant="primaryBlue"
              size="sm"
              onClick={() => {
                setIsCreatingSheet(true);
                setTitle("");
                setSheetUrl("https://codeforces.com/group/MWSDmqGsZm/contest/219158");
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Sheet (Codeforces Link)
            </Button>
          )
        }
      />

      {feedback && <AlertBanner variant="success">{feedback}</AlertBanner>}

      {/* Add Sheet Form Modal */}
      {isCreatingSheet && (
        <EditorPanel
          title="Add Sheet from Codeforces"
          accent="purple"
          onClose={() => setIsCreatingSheet(false)}
        >
          <Form onSubmit={handleCreateSheet} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <FormField label="Sheet Title">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Sheet #1 (Data types - Conditions)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </FormField>

              <FormField label="Target Scope / Level">
                <div className="grid grid-cols-2 gap-2">
                  <Select
                    value={visibility}
                    onValueChange={(v) => setVisibility(v as "GLOBAL" | "SQUAD")}
                  >
                    <SelectTrigger className="h-9 text-xs font-bold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="GLOBAL">Global Level</SelectItem>
                      <SelectItem value="SQUAD">Specific Group</SelectItem>
                    </SelectContent>
                  </Select>

                  {visibility === "GLOBAL" ? (
                    <Select value={String(level)} onValueChange={(v) => setLevel(Number(v))}>
                      <SelectTrigger className="h-9 text-xs font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Level 0 (Beginners)</SelectItem>
                        <SelectItem value="1">Level 0.5 (Accelerated)</SelectItem>
                        <SelectItem value="2">Level 1 (Intermediate)</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Select value={squadId} onValueChange={setSquadId}>
                      <SelectTrigger className="h-9 text-xs font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {squadOptions.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </FormField>
            </div>

            {/* Primary Field: Link for Sheet from Codeforces */}
            <FormField
              label="Link for Sheet from Codeforces (Contest / Group Mashup / Gym)"
              labelClassName="font-bold text-purple-900 dark:text-purple-300"
              className="rounded-md border border-purple-200 bg-purple-50 p-3 text-xs dark:border-purple-800/60 dark:bg-purple-950/30"
              hint={
                <span className="text-purple-700 dark:text-purple-400">
                  Paste the Codeforces link directly (e.g. Assiut Sheet, Gym contest, or group problemset mashup). Trainees will open and solve the entire sheet on Codeforces.
                </span>
              }
            >
              <Input
                type="url"
                required
                placeholder="https://codeforces.com/group/MWSDmqGsZm/contest/219158"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                className="border-purple-300 bg-white font-mono text-xs dark:border-purple-700 dark:bg-zinc-900"
              />
            </FormField>

            <FormField label="Description / Instructions (Optional)">
              <Input
                type="text"
                placeholder="e.g. Mandatory weekly practice. Solve all A-E problems on Codeforces."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>

            {/* Toggle for optional individual problem breakdown */}
            <div className="pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowOptionalProblems(!showOptionalProblems)}
                className="text-xs text-blue-600 dark:text-sky-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer hover:bg-transparent justify-start h-auto p-0"
              >
                <span>{showOptionalProblems ? "▼ Hide problem breakdown" : "▶ Add optional individual problem breakdown"}</span>
              </Button>
            </div>

            {showOptionalProblems && (
              <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-200">
                    Problems in this Sheet ({problems.length}):
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleAddProblemRow}
                    className="text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer hover:bg-transparent h-auto p-0"
                  >
                    + Add Row
                  </Button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto p-1">
                  {problems.map((p, idx) => (
                    <div
                      key={idx}
                      className="p-2 rounded border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-800/40 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs"
                    >
                      <div className="sm:col-span-1 text-center font-mono text-gray-400 font-bold">
                        #{idx + 1}
                      </div>

                      <div className="sm:col-span-4">
                        <Input
                          type="text"
                          placeholder="Problem Title (e.g. Watermelon)"
                          value={p.title}
                          onChange={(e) => handleProblemChange(idx, "title", e.target.value)}
                          className="h-8 border-gray-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <Input
                          type="url"
                          placeholder="https://codeforces.com/problemset/problem/..."
                          value={p.problemUrl}
                          onChange={(e) => handleProblemChange(idx, "problemUrl", e.target.value)}
                          className="h-8 border-gray-300 bg-white font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>

                      <div className="sm:col-span-1">
                        <Input
                          type="number"
                          placeholder="Rating"
                          value={p.rating || ""}
                          onChange={(e) => handleProblemChange(idx, "rating", Number(e.target.value))}
                          className="h-8 border-gray-300 bg-white px-1.5 text-center font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>

                      <div className="sm:col-span-1 text-center">
                        {problems.length > 1 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            type="button"
                            onClick={() => handleRemoveProblemRow(idx)}
                            className="h-7 w-7 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <EditorActions
              onCancel={() => setIsCreatingSheet(false)}
              submitLabel={isSubmitting ? "Creating Sheet..." : "Save Sheet from Codeforces"}
              busy={isSubmitting}
              className="border-t border-gray-100 pt-2 dark:border-zinc-800"
            />
          </Form>
        </EditorPanel>
      )}

      {/* Sheets List with Accordion */}
      <div className="space-y-3">
        {sheets.length === 0 ? (
          <EmptyState
            title={'No curriculum sheets created yet. Click "Add Sheet (Codeforces Link)" to add your first Codeforces sheet!'}
            className="rounded border border-dashed border-gray-300 dark:border-zinc-800"
          />
        ) : (
          sheets.map((sheet) => {
            const isExpanded = expandedSheetId === sheet.id;
            const taskCount = sheet.tasks?.length || 0;
            const isGlobal = sheet.visibility === "GLOBAL";
            const cfSheetUrl = extractCodeforcesSheetUrl(sheet);

            return (
              <div
                key={sheet.id}
                className="rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs overflow-hidden"
              >
                {/* Header row */}
                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <BookOpen className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100 truncate">
                          {sheet.title}
                        </span>
                        {isGlobal ? (
                          <StatusPill color="purple" className="shrink-0">
                            Level {sheet.level ?? 0}
                          </StatusPill>
                        ) : (
                          <StatusPill color="amber" className="shrink-0">
                            {sheet.squad?.name || "Group Sheet"}
                          </StatusPill>
                        )}
                      </div>

                      {sheet.description && (
                        <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">
                          {sheet.description.replace(/Codeforces Sheet:\s*https?:\/\/[^\s]+/gi, "").trim() ||
                            sheet.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions & Codeforces Sheet Link Button */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    {cfSheetUrl && (
                      <a
                        href={cfSheetUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-xs transition-colors"
                        title="Open this sheet on Codeforces"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Sheet on Codeforces ↗</span>
                      </a>
                    )}

                    {/* Remove Sheet Button */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteSheet(sheet.id, sheet.title)}
                      disabled={deletingSheetId === sheet.id}
                      className="border-red-200 px-2.5 font-semibold text-red-600 hover:bg-red-50 hover:text-red-600 dark:border-red-800/60 dark:text-red-400 dark:hover:bg-red-950/40"
                      title="Remove this sheet"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Remove</span>
                    </Button>

                    {taskCount > 0 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => toggleExpand(sheet.id)}
                        title={isExpanded ? "Collapse problems" : "Expand problems"}
                        className="h-7 w-7 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-zinc-800 dark:hover:text-gray-200"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Display Codeforces Sheet URL bar */}
                {cfSheetUrl && (
                  <div className="px-3.5 py-1.5 bg-gray-50 dark:bg-zinc-800/60 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between text-[11px] font-mono text-gray-600 dark:text-gray-400">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-gray-400 shrink-0 font-bold">CF Sheet Link:</span>
                      <a
                        href={cfSheetUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-purple-600 dark:text-purple-400 hover:underline truncate"
                      >
                        {cfSheetUrl}
                      </a>
                    </div>
                    {taskCount > 0 && (
                      <span className="text-gray-400 shrink-0 ml-2">
                        {taskCount} problems tracked
                      </span>
                    )}
                  </div>
                )}

                {/* Expanded Problems */}
                {isExpanded && taskCount > 0 && (
                  <div className="border-t border-gray-100 dark:border-zinc-800 p-3 bg-gray-50/40 dark:bg-zinc-900/60 space-y-2">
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
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-sky-300 hover:underline font-mono text-[11px] border border-blue-200 dark:border-blue-900/60 font-bold"
                            >
                              <span>Codeforces</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
