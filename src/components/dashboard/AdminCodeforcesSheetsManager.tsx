// src/components/dashboard/AdminCodeforcesSheetsManager.tsx
"use client";

import { cn } from "@/lib/utils";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Plus,
  ExternalLink,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Trash2,
  Download,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { TraineePicker } from "@/components/forms/trainee-picker";
import { Form } from "@/components/forms/form";
import { SearchInput } from "@/components/forms/search-input";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";
import { type SheetTask } from "@/types";
import { AUTHORABLE_LEVELS, LEVEL_1, levelBadgeLabel } from "@/lib/squad-level";
import { codeforcesUrlFromDescription } from "@/lib/sheet-link";
import { apiErrorMessage } from "@/lib/api-error";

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
  level?: number | null;
  tasks?: SheetTask[];
}

interface AdminCodeforcesSheetsManagerProps {
  initialSheets: SheetRecord[];
}

interface Trainee {
  id: string;
  name: string;
  cfHandle: string | null;
  group: string;
}

// `Sheet` has no sheetUrl column, so the admin pastes the Codeforces link and it is
// stored inside `description` (see handleCreateSheet) and read back out here.
// Returns null when the sheet genuinely has no link — never invent one.
export function extractCodeforcesSheetUrl(sheet: SheetRecord): string | null {
  if (sheet.sheetUrl) return sheet.sheetUrl;
  return codeforcesUrlFromDescription(sheet.description);
}

const GROUP_SHEET_URL_RE =
  /^https?:\/\/(www\.)?codeforces\.com\/group\/[A-Za-z0-9_-]+\/contest\/\d+/i;

interface ImportResult {
  imported: number;
  skipped: number;
  total: number;
  tasks: { id: string; title: string; problemUrl: string; platform: string; order: number }[];
}

async function runGroupImport(sheetId: string, url: string): Promise<ImportResult> {
  const res = await fetch(`/api/sheets/${sheetId}/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(apiErrorMessage(data, "Failed to import problems from Codeforces."));
  }
  return data as ImportResult;
}

export function AdminCodeforcesSheetsManager({
  initialSheets,
}: AdminCodeforcesSheetsManagerProps) {
  const router = useRouter();
  const [sheets, setSheets] = useState<SheetRecord[]>(initialSheets);
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);
  const [levelFilter, setLevelFilter] = useState<"all" | number>("all");
  const [sheetQuery, setSheetQuery] = useState("");

  const filteredSheets = useMemo(() => {
    const q = sheetQuery.trim().toLowerCase();
    return sheets.filter((sheet) => {
      if (levelFilter !== "all" && sheet.level !== levelFilter) return false;
      if (!q) return true;
      return (
        sheet.title.toLowerCase().includes(q) ||
        (sheet.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sheets, levelFilter, sheetQuery]);

  const [expandedSheetId, setExpandedSheetId] = useState<string | null>(
    initialSheets.length > 0 ? initialSheets[0].id : null
  );

  // New Sheet form state
  const [title, setTitle] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState<number>(LEVEL_1);
  const [showOptionalProblems, setShowOptionalProblems] = useState(false);
  const [problems, setProblems] = useState<CodeforcesTaskInput[]>([
    { title: "", problemUrl: "", rating: undefined },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Successes fade on their own; failures stay on screen until dismissed, so a
  // validation message can't disappear before it's read.
  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    if (ok) feedbackTimer.current = setTimeout(() => setFeedback(null), 5000);
  };

  // Marking a problem solved is a coach action: pick a trainee, tick on their behalf.
  const [trainees, setTrainees] = useState<Trainee[]>([]);
  const [traineeId, setTraineeId] = useState("");
  const [completedTaskIds, setCompletedTaskIds] = useState<Set<string>>(new Set());
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/users?role=TRAINEE")
      .then((r) => (r.ok ? r.json() : { users: [] }))
      .then((d: { users?: (Trainee & { squad?: { name?: string } | null })[] }) =>
        setTrainees(
          [...(d.users ?? [])]
            .map((u) => ({
              id: u.id,
              name: u.name,
              cfHandle: u.cfHandle ?? null,
              group: u.squad?.name || "Unassigned",
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
        )
      )
      .catch(() => setTrainees([]));
  }, []);

  useEffect(() => {
    if (!traineeId || !expandedSheetId) {
      setCompletedTaskIds(new Set());
      return;
    }
    let alive = true;
    fetch(`/api/sheets/${expandedSheetId}/progress?userId=${encodeURIComponent(traineeId)}`)
      .then((r) => (r.ok ? r.json() : { completedTaskIds: [] }))
      .then((d) => {
        if (alive) setCompletedTaskIds(new Set<string>(d.completedTaskIds ?? []));
      })
      .catch(() => {
        if (alive) setCompletedTaskIds(new Set());
      });
    return () => {
      alive = false;
    };
  }, [traineeId, expandedSheetId]);

  const handleMarkSolved = async (sheet: SheetRecord, taskId: string, next: boolean) => {
    if (!traineeId || togglingTaskId) return;
    setTogglingTaskId(taskId);
    try {
      const res = await fetch(`/api/tasks/${taskId}/progress`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: next, targetUserId: traineeId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(apiErrorMessage(data, `Could not update this problem on "${sheet.title}".`), false);
        return;
      }

      setCompletedTaskIds((prev) => {
        const ids = new Set(prev);
        if (next) ids.add(taskId);
        else ids.delete(taskId);
        return ids;
      });

      const name = trainees.find((t) => t.id === traineeId)?.name ?? "Trainee";
      const xpDelta = typeof data.xpDelta === "number" ? data.xpDelta : 0;
      showFeedback(
        xpDelta !== 0
          ? `${name}: ${xpDelta > 0 ? "+" : ""}${xpDelta} XP on "${sheet.title}".`
          : `${name} marked ${next ? "solved" : "unsolved"} on "${sheet.title}".`
      );
      router.refresh();
    } catch {
      showFeedback("Network error updating this problem. Nothing was saved.", false);
    } finally {
      setTogglingTaskId(null);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedSheetId((prev) => (prev === id ? null : id));
  };

  const handleAddProblemRow = () => {
    setProblems((prev) => [
      ...prev,
      {
        title: "",
        problemUrl: "",
        rating: undefined,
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
    if (!title.trim() || isSubmitting) return;

    if (!sheetUrl.trim()) {
      showFeedback(
        "A Codeforces sheet link is required — paste the contest, group mashup or gym URL.",
        false
      );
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

      const payload = {
        title: title.trim(),
        description: combinedDescription,
        level,
        tasks: validProblems.map((p) => ({
          title: p.title.trim(),
          problemUrl: p.problemUrl.trim(),
          platform: "CODEFORCES",
          rating: p.rating ? Number(p.rating) : undefined,
        })),
      };

      const res = await fetch("/api/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(
          apiErrorMessage(data, "Failed to create sheet.", { title: "Sheet title" }),
          false
        );
        return;
      }

      const newSheet: SheetRecord = {
        id: data.sheet.id,
        title: data.sheet.title,
        description: data.sheet.description,
        sheetUrl: cleanSheetUrl,
        level: data.sheet.level,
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

      // Group links are invisible to the CF API, so import their problem list
      // immediately and let a coach mark solves for each trainee.
      let createFeedback = `Sheet "${newSheet.title}" created with direct Codeforces link! Synced live to database.`;
      let createOk = true;
      if (GROUP_SHEET_URL_RE.test(cleanSheetUrl)) {
        try {
          const imp = await runGroupImport(newSheet.id, cleanSheetUrl);
          if (imp.tasks.length > 0) {
            newSheet.tasks = [...(newSheet.tasks ?? []), ...imp.tasks];
          }
          createFeedback = `Sheet "${newSheet.title}" created and imported ${imp.imported} problem(s) from the group link. Mark problems solved for trainees from this panel (Codeforces can't report group solves).`;
        } catch (err) {
          createOk = false;
          createFeedback = `Sheet "${newSheet.title}" was created, but importing its problems failed: ${err instanceof Error ? err.message : "unknown error"}. Retry with the Import button.`;
        }
      }

      setSheets((prev) => [newSheet, ...prev]);
      setExpandedSheetId(newSheet.id);
      setIsCreatingSheet(false);
      setTitle("");
      setSheetUrl("");
      setDescription("");
      setShowOptionalProblems(false);

      // Force Next.js server components to re-fetch freshly updated data
      router.refresh();

      showFeedback(createFeedback, createOk);
    } catch {
      showFeedback("Network error creating sheet. Nothing was saved.", false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const [deletingSheetId, setDeletingSheetId] = useState<string | null>(null);
  const [importingSheetId, setImportingSheetId] = useState<string | null>(null);
  const [linkInputSheetId, setLinkInputSheetId] = useState<string | null>(null);
  const [linkInputValue, setLinkInputValue] = useState("");

  const handleAddLinkAndImport = async (sheet: SheetRecord) => {
    const url = linkInputValue.trim();
    if (!url || importingSheetId) return;

    setImportingSheetId(sheet.id);
    try {
      // The import route also stores the link in the sheet description when absent.
      const imp = await runGroupImport(sheet.id, url);
      setSheets((prev) =>
        prev.map((s) =>
          s.id === sheet.id
            ? { ...s, sheetUrl: url, tasks: [...(s.tasks ?? []), ...imp.tasks] }
            : s
        )
      );
      setLinkInputSheetId(null);
      setExpandedSheetId(sheet.id);
      router.refresh();
      showFeedback(
        `Link added to "${sheet.title}" and imported ${imp.imported} problem(s)${imp.skipped > 0 ? ` (${imp.skipped} already present)` : ""}.`
      );
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : "Failed to add the link and import problems.",
        false
      );
    } finally {
      setImportingSheetId(null);
    }
  };

  const handleImportProblems = async (sheet: SheetRecord) => {
    const url = extractCodeforcesSheetUrl(sheet);
    if (!url || importingSheetId) return;

    setImportingSheetId(sheet.id);
    try {
      const imp = await runGroupImport(sheet.id, url);
      setSheets((prev) =>
        prev.map((s) =>
          s.id === sheet.id ? { ...s, tasks: [...(s.tasks ?? []), ...imp.tasks] } : s
        )
      );
      setExpandedSheetId(sheet.id);
      router.refresh();
      showFeedback(
        imp.imported > 0
          ? `Imported ${imp.imported} problem(s) into "${sheet.title}"${imp.skipped > 0 ? ` (${imp.skipped} already present, skipped)` : ""}.`
          : `All ${imp.total} problems from the link are already in "${sheet.title}" — nothing to import.`
      );
    } catch (err) {
      showFeedback(
        err instanceof Error ? err.message : "Failed to import problems.",
        false
      );
    } finally {
      setImportingSheetId(null);
    }
  };

  const handleDeleteSheet = async (
    sheetId: string,
    sheetTitle: string,
    problemCount: number
  ) => {
    // The sheet row is hard-deleted and its tasks + every trainee's progress on
    // them cascade with it, so the warning has to say exactly that.
    if (
      !confirm(
        `Delete "${sheetTitle}"? This removes ${problemCount} problem${
          problemCount === 1 ? "" : "s"
        } and every trainee's completion record on them. XP already awarded stays. This cannot be undone.`
      )
    ) {
      return;
    }

    setDeletingSheetId(sheetId);
    try {
      const res = await fetch(`/api/sheets/${sheetId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showFeedback(apiErrorMessage(data, "Failed to remove the sheet."), false);
        return;
      }

      setSheets((prev) => prev.filter((s) => s.id !== sheetId));
      if (expandedSheetId === sheetId) {
        setExpandedSheetId(null);
      }

      // Force Next.js server components to re-fetch freshly updated data
      router.refresh();

      showFeedback(`Sheet "${sheetTitle}" removed.`);
    } catch {
      showFeedback("Network error deleting the sheet. It is still listed.", false);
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
                setSheetUrl("");
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Sheet (Codeforces Link)
            </Button>
          )
        }
      />

      {feedback && (
        <AlertBanner
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}
        >
          {feedback.text}
        </AlertBanner>
      )}

      {/* Add Sheet Form Modal */}
      {isCreatingSheet && (
        <EditorPanel
          title="Add Sheet from Codeforces"
          accent="teal"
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

              <FormField label="Target Level">
                <Select value={String(level)} onValueChange={(v) => setLevel(Number(v))}>
                  <SelectTrigger className="h-9 text-xs font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AUTHORABLE_LEVELS.map((lvl) => (
                      <SelectItem key={lvl} value={String(lvl)}>
                        {levelBadgeLabel(lvl)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            {/* Primary Field: Link for Sheet from Codeforces */}
            <FormField
              label="Link for Sheet from Codeforces (Contest / Group Mashup / Gym)"
              labelClassName="font-bold text-teal-900 dark:text-teal-300"
              className="rounded-md border border-teal-200 bg-teal-50 p-3 text-xs dark:border-teal-800/60 dark:bg-teal-950/30"
              hint={
                <span className="text-teal-700 dark:text-teal-400">
                  Paste the Codeforces link directly (e.g. Assiut Sheet, Gym contest, or group problemset mashup). Trainees will open and solve the entire sheet on Codeforces.
                </span>
              }
            >
              <Input
                type="url"
                required
                placeholder="https://codeforces.com/group/<groupHandle>/contest/<contestId>"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                className="border-teal-300 bg-white font-mono text-xs dark:border-teal-700 dark:bg-zinc-900"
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
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer hover:bg-transparent justify-start h-auto p-0"
              >
                <span>{showOptionalProblems ? "Hide problem breakdown" : "Add optional individual problem breakdown"}</span>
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
                    className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer hover:bg-transparent h-auto p-0"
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
                      <div className="sm:col-span-1 text-center font-mono text-gray-500 dark:text-gray-400 font-bold">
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
                            aria-label="Remove this problem"
                            className="h-7 w-7 text-gray-500 dark:text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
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

      {/* Filter Toolbar */}
      {sheets.length > 0 && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-gray-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Level
            </span>
            <SegmentedToggle<"all" | number>
              ariaLabel="Filter sheets by level"
              value={levelFilter}
              onChange={setLevelFilter}
              options={[
                { value: "all", label: `All (${sheets.length})` },
                ...AUTHORABLE_LEVELS.map((lvl) => ({
                  value: lvl,
                  label: `${levelBadgeLabel(lvl)} (${sheets.filter((s) => s.level === lvl).length})`,
                })),
              ]}
            />
          </div>

          <SearchInput
            value={sheetQuery}
            onChange={setSheetQuery}
            placeholder="Search sheet title..."
            className="w-full sm:w-64"
          />
        </div>
      )}

      {/* Sheets List with Accordion */}
      <div className="space-y-3">
        {sheets.length === 0 ? (
          <EmptyState
            title={'No curriculum sheets created yet. Click "Add Sheet (Codeforces Link)" to add your first Codeforces sheet!'}
            className="rounded-xl border border-dashed border-gray-300 dark:border-zinc-800"
          />
        ) : filteredSheets.length === 0 ? (
          <EmptyState
            title="No sheets match this filter"
            hint="Pick another level or clear the search query."
            className="rounded-xl border border-dashed border-gray-300 dark:border-zinc-800"
          />
        ) : (
          filteredSheets.map((sheet) => {
            const isExpanded = expandedSheetId === sheet.id;
            const taskCount = sheet.tasks?.length || 0;
            const cfSheetUrl = extractCodeforcesSheetUrl(sheet);

            return (
              <div
                key={sheet.id}
                className="rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
              >
                {/* Header row */}
                <div className={cn("p-4 flex justify-between gap-3 sm:flex-row sm:items-center", cfSheetUrl ? "flex-col" : "items-center")}>
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap">
                        <span className="min-w-0 break-words font-bold text-xs sm:text-sm text-gray-900 dark:text-gray-100 sm:truncate">
                          {sheet.title}
                        </span>
                        <StatusPill color="teal" className="shrink-0 whitespace-nowrap">
                          {typeof sheet.level === "number" ? `Level ${sheet.level}` : "No level"}
                        </StatusPill>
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
                        className="cf-nav-tab inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition-colors"
                        title="Open this sheet on Codeforces"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Sheet on Codeforces</span>
                      </a>
                    )}

                    {cfSheetUrl && GROUP_SHEET_URL_RE.test(cfSheetUrl) && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleImportProblems(sheet)}
                        disabled={importingSheetId === sheet.id}
                        className="border-teal-200 px-2.5 font-semibold text-teal-700 hover:bg-teal-50 dark:border-teal-800/60 dark:text-teal-300 dark:hover:bg-teal-950/40"
                        title="Import the problem list from this group link"
                      >
                        <Download className={`w-3.5 h-3.5 ${importingSheetId === sheet.id ? "animate-pulse" : ""}`} />
                        <span className="hidden sm:inline">
                          {importingSheetId === sheet.id ? "Importing..." : "Import problems"}
                        </span>
                      </Button>
                    )}

                    {/* Remove Sheet Button */}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteSheet(sheet.id, sheet.title, taskCount)}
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
                        aria-label={isExpanded ? "Collapse problems" : "Expand problems"}
                        className="h-7 w-7 text-gray-500 dark:text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-zinc-800 dark:hover:text-gray-200"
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

                {/* Sheet link bar: display existing link, or add one + import its problems */}
                <div className="px-3.5 py-1.5 bg-gray-50 dark:bg-zinc-800/60 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px] font-mono text-gray-600 dark:text-gray-400">
                  {cfSheetUrl ? (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-gray-500 dark:text-gray-400 shrink-0 font-bold">CF Sheet Link:</span>
                      <a
                        href={cfSheetUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="text-teal-600 dark:text-teal-400 hover:underline truncate"
                      >
                        {cfSheetUrl}
                      </a>
                    </div>
                  ) : linkInputSheetId === sheet.id ? (
                    <div className="flex w-full items-center gap-2">
                      <Input
                        type="url"
                        value={linkInputValue}
                        onChange={(e) => setLinkInputValue(e.target.value)}
                        placeholder="https://codeforces.com/group/<groupHandle>/contest/<contestId>"
                        className="h-7 flex-1 font-mono text-[11px]"
                        autoFocus
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="primaryBlue"
                        disabled={importingSheetId === sheet.id || !linkInputValue.trim()}
                        onClick={() => handleAddLinkAndImport(sheet)}
                        className="shrink-0 text-[11px]"
                      >
                        <Download className="w-3 h-3" />
                        {importingSheetId === sheet.id ? "Importing..." : "Add link & import"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setLinkInputSheetId(null)}
                        className="shrink-0 text-[11px]"
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <span className="text-gray-500 dark:text-gray-400">
                        <span className="font-bold">CF Sheet Link:</span> none yet
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setLinkInputSheetId(sheet.id);
                          setLinkInputValue("");
                        }}
                        className="shrink-0 border-teal-200 px-2 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:border-teal-800/60 dark:text-teal-300 dark:hover:bg-teal-950/40"
                      >
                        <Plus className="w-3 h-3" />
                        Add Sheet Link
                      </Button>
                    </>
                  )}
                  {taskCount > 0 && cfSheetUrl && (
                    <span className="text-gray-500 dark:text-gray-400 shrink-0">
                      {taskCount} problems tracked
                    </span>
                  )}
                </div>

                {/* Expanded Problems + coach mark-solve panel */}
                {isExpanded && taskCount > 0 && (
                  <div className="border-t border-gray-100 dark:border-zinc-800 p-3 bg-gray-50/40 dark:bg-zinc-900/60 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wide shrink-0">
                        Mark solved for
                      </span>
                      <TraineePicker
                        trainees={trainees}
                        value={traineeId}
                        onChange={setTraineeId}
                        size="sm"
                        className="w-full min-w-0 flex-1 basis-full sm:min-w-[300px] sm:basis-0"
                      />
                    </div>
                    {!traineeId && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400">
                        Pick a trainee, then click a problem to tick it for them.
                      </p>
                    )}

                    <div className="grid gap-1.5">
                      {sheet.tasks?.map((task, idx) => {
                        // Codeforces problems are only ever marked by the handle sync;
                        // group/imported (INTERNAL) ones are what a coach can tick.
                        const isCodeforcesTask = task.platform === "CODEFORCES";
                        const isSolved = completedTaskIds.has(task.id);
                        return (
                          <div
                            key={task.id || idx}
                            className="flex min-w-0 items-center justify-between gap-2 p-2 rounded border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs"
                          >
                            <button
                              type="button"
                              disabled={isCodeforcesTask || !traineeId || togglingTaskId === task.id}
                              onClick={() => handleMarkSolved(sheet, task.id, !isSolved)}
                              title={
                                isCodeforcesTask
                                  ? "Synced automatically from Codeforces — not clickable"
                                  : isSolved
                                    ? "Mark unsolved"
                                    : "Mark solved for the selected trainee"
                              }
                              className="flex min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default"
                            >
                              {isSolved ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                              ) : (
                                <Circle className="h-4 w-4 shrink-0 text-gray-500 dark:text-gray-400" />
                              )}
                              <span className="font-mono text-gray-500 dark:text-gray-400 text-[11px] w-4 shrink-0">
                                {idx + 1}.
                              </span>
                              <span className="font-semibold text-gray-900 dark:text-gray-100 truncate">
                                {task.title}
                              </span>
                            </button>

                            <div className="flex items-center gap-2 shrink-0">
                              {task.rating && (
                                <Badge variant="secondary" className="text-[10px] font-mono font-bold">
                                  {task.rating}
                                </Badge>
                              )}
                              <a
                                href={task.problemUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:underline font-mono text-[11px] border border-sky-200 dark:border-sky-900/60 font-bold"
                              >
                                <span>Codeforces</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            </div>
                          </div>
                        );
                      })}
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
