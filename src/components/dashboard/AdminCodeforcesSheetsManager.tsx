// src/components/dashboard/AdminCodeforcesSheetsManager.tsx
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Plus,
  ExternalLink,
  BookOpen,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  X,
  Trash2,
  Sparkles,
  Link2,
  Globe,
  Radio,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  subscribeSheets,
  saveSheetRealtime,
  deleteSheetRealtime,
  RealtimeSheet,
} from "@/lib/realtime-service";

export interface CodeforcesTaskInput {
  title: string;
  problemUrl: string;
  rating?: number;
}

export interface SheetTaskRecord {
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
  sheetUrl?: string | null;
  visibility: "GLOBAL" | "SQUAD";
  level?: number | null;
  squadId?: string | null;
  squad?: { id: string; name: string } | null;
  tasks?: SheetTaskRecord[];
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
  const [isRealtimeActive, setIsRealtimeActive] = useState(true);
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);

  // Realtime Firestore sync subscription
  useEffect(() => {
    const unsubscribe = subscribeSheets(
      (liveSheets) => {
        if (liveSheets && liveSheets.length > 0) {
          setSheets((prev) => {
            const mapped: SheetRecord[] = liveSheets.map((sh) => {
              const existing = prev.find((s) => s.id === sh.id);
              return {
                id: sh.id,
                title: sh.title,
                description: sh.description,
                sheetUrl: sh.cfSheetUrl,
                visibility: sh.visibility,
                level: sh.level,
                squadId: sh.squadId,
                squad: existing?.squad || null,
                tasks: existing?.tasks || (sh.tasks as any) || [],
              };
            });
            const map = new Map<string, SheetRecord>();
            prev.forEach((s) => map.set(s.id, s));
            mapped.forEach((s) => map.set(s.id, { ...map.get(s.id), ...s }));
            return Array.from(map.values());
          });
        }
        setIsRealtimeActive(true);
      },
      () => setIsRealtimeActive(false)
    );

    return () => unsubscribe();
  }, []);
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

      // Sync to Firestore in real-time
      saveSheetRealtime({
        id: newSheet.id,
        title: newSheet.title,
        description: newSheet.description || undefined,
        cfSheetUrl: newSheet.sheetUrl || undefined,
        visibility: newSheet.visibility,
        level: newSheet.level,
        squadId: newSheet.squadId,
        tasksCount: newSheet.tasks?.length || 0,
        createdAt: new Date().toISOString(),
      }).catch(() => {});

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

      // Sync deletion to Firestore in real-time
      deleteSheetRealtime(sheetId).catch(() => {});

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
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
            Codeforces Problem Sheets ({sheets.length})
          </h2>
        </div>

        {!isCreatingSheet && (
          <button
            onClick={() => {
              setIsCreatingSheet(true);
              setTitle("");
              setSheetUrl("https://codeforces.com/group/MWSDmqGsZm/contest/219158");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Sheet (Codeforces Link)</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Add Sheet Form Modal */}
      {isCreatingSheet && (
        <form
          onSubmit={handleCreateSheet}
          className="p-4 rounded-lg border border-purple-300 dark:border-purple-800 bg-white dark:bg-zinc-900 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b pb-2 border-gray-200 dark:border-zinc-800">
            <span className="font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-purple-600" />
              <span>Add Sheet from Codeforces</span>
            </span>
            <button
              type="button"
              onClick={() => setIsCreatingSheet(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Sheet Title
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Sheet #1 (Data types - Conditions)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-medium"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">
                Target Scope / Level
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-bold"
                >
                  <option value="GLOBAL">Global Level</option>
                  <option value="SQUAD">Specific Group</option>
                </select>

                {visibility === "GLOBAL" ? (
                  <select
                    value={level}
                    onChange={(e) => setLevel(Number(e.target.value))}
                    className="px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-bold"
                  >
                    <option value={0}>Level 0 (Beginners)</option>
                    <option value={1}>Level 0.5 (Accelerated)</option>
                    <option value={2}>Level 1 (Intermediate)</option>
                  </select>
                ) : (
                  <select
                    value={squadId}
                    onChange={(e) => setSquadId(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-bold"
                  >
                    {squadOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          </div>

          {/* Primary Field: Link for Sheet from Codeforces */}
          <div className="space-y-1 text-xs p-3 rounded-md bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60">
            <label className="font-bold text-purple-900 dark:text-purple-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-purple-600" />
              <span>Link for Sheet from Codeforces (Contest / Group Mashup / Gym)</span>
            </label>
            <input
              type="url"
              required
              placeholder="https://codeforces.com/group/MWSDmqGsZm/contest/219158"
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-purple-300 dark:border-purple-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-gray-100 font-mono text-xs"
            />
            <p className="text-[11px] text-purple-700 dark:text-purple-400 mt-1">
              Paste the Codeforces link directly (e.g. Assiut Sheet, Gym contest, or group problemset mashup). Trainees will open and solve the entire sheet on Codeforces.
            </p>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-gray-700 dark:text-gray-300">
              Description / Instructions (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Mandatory weekly practice. Solve all A-E problems on Codeforces."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
            />
          </div>

          {/* Toggle for optional individual problem breakdown */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowOptionalProblems(!showOptionalProblems)}
              className="text-xs text-blue-600 dark:text-sky-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>{showOptionalProblems ? "▼ Hide problem breakdown" : "▶ Add optional individual problem breakdown"}</span>
            </button>
          </div>

          {showOptionalProblems && (
            <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-gray-800 dark:text-gray-200">
                  Problems in this Sheet ({problems.length}):
                </span>
                <button
                  type="button"
                  onClick={handleAddProblemRow}
                  className="text-[11px] font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  + Add Row
                </button>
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
                      <input
                        type="text"
                        placeholder="Problem Title (e.g. Watermelon)"
                        value={p.title}
                        onChange={(e) => handleProblemChange(idx, "title", e.target.value)}
                        className="w-full px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-gray-100"
                      />
                    </div>

                    <div className="sm:col-span-5">
                      <input
                        type="url"
                        placeholder="https://codeforces.com/problemset/problem/..."
                        value={p.problemUrl}
                        onChange={(e) => handleProblemChange(idx, "problemUrl", e.target.value)}
                        className="w-full px-2 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-gray-100 font-mono text-[11px]"
                      />
                    </div>

                    <div className="sm:col-span-1">
                      <input
                        type="number"
                        placeholder="Rating"
                        value={p.rating || ""}
                        onChange={(e) => handleProblemChange(idx, "rating", Number(e.target.value))}
                        className="w-full px-1.5 py-1 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-900 dark:text-gray-100 font-mono text-[11px] text-center"
                      />
                    </div>

                    <div className="sm:col-span-1 text-center">
                      {problems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveProblemRow(idx)}
                          className="text-gray-400 hover:text-red-600 p-1 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsCreatingSheet(false)}
              className="px-3 py-1.5 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs"
            >
              {isSubmitting ? "Creating Sheet..." : "Save Sheet from Codeforces"}
            </button>
          </div>
        </form>
      )}

      {/* Sheets List with Accordion */}
      <div className="space-y-3">
        {sheets.length === 0 ? (
          <div className="p-8 text-center rounded border border-dashed border-gray-300 dark:border-zinc-800 text-gray-400 text-xs">
            No curriculum sheets created yet. Click &quot;Add Sheet (Codeforces Link)&quot; to add your first Codeforces sheet!
          </div>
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
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono border-purple-300 text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 shrink-0"
                          >
                            Level {sheet.level ?? 0}
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono border-amber-300 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 shrink-0"
                          >
                            {sheet.squad?.name || "Group Sheet"}
                          </Badge>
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
                    <button
                      type="button"
                      onClick={() => handleDeleteSheet(sheet.id, sheet.title)}
                      disabled={deletingSheetId === sheet.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      title="Remove this sheet"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Remove</span>
                    </button>

                    {taskCount > 0 && (
                      <button
                        onClick={() => toggleExpand(sheet.id)}
                        className="p-1.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer"
                        title={isExpanded ? "Collapse problems" : "Expand problems"}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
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
