// src/components/dashboard/AdminCodeforcesSheetsManager.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Plus,
  ExternalLink,
  Link2,
  ChevronDown,
  ChevronUp,
  Trash2,
  Download,
  CheckCircle2,
  Circle,
  Pencil,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { TraineePicker } from "@/components/forms/trainee-picker";
import { Form } from "@/components/forms/form";
import { SearchInput } from "@/components/forms/search-input";
import { SeasonField, SeasonPill } from "@/components/forms/season-field";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { RowAction, RowLink, SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";
import { type SheetTask } from "@/types";
import { AUTHORABLE_LEVELS, LEVEL_1, levelBadgeLabel } from "@/lib/squad-level";
import { codeforcesUrlFromDescription, describeSheet, noteFromDescription, parseContestLink } from "@/lib/sheet-link";
import { useApi } from "@/hooks/use-api";
import { apiErrorMessage } from "@/lib/api-error";
import { cn } from "@/lib/utils";

interface ProblemRow {
  title: string;
  problemUrl: string;
  rating: string;
}

const EMPTY_ROW: ProblemRow = { title: "", problemUrl: "", rating: "" };

export interface SheetRecord {
  id: string;
  title: string;
  description?: string | null;
  sheetUrl?: string | null;
  level?: number | null;
  camp: boolean;
  tasks?: SheetTask[];
}

interface AdminCodeforcesSheetsManagerProps {
  initialSheets: SheetRecord[];
  /** The camp's first day, or null in a community that runs none. */
  campStartsOn: string | null;
}

interface RosterUser {
  id: string;
  name: string;
  cfHandle: string | null;
  squad: { name: string } | null;
}

// `Sheet` has no sheetUrl column, so the admin pastes the Codeforces link and it is
// stored inside `description` (see describeSheet) and read back out here.
// Returns null when the sheet genuinely has no link — never invent one.
function extractCodeforcesSheetUrl(sheet: SheetRecord): string | null {
  if (sheet.sheetUrl) return sheet.sheetUrl;
  return codeforcesUrlFromDescription(sheet.description);
}

interface ImportResult {
  imported: number;
  skipped: number;
  total: number;
  tasks: SheetTask[];
}

const FIELD_NAMES = { title: "Title", description: "Description", level: "Level" };

const problemCount = (n: number) => `${n} ${n === 1 ? "problem" : "problems"}`;

async function runImport(sheetId: string, url: string): Promise<ImportResult> {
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
  campStartsOn,
}: AdminCodeforcesSheetsManagerProps) {
  const router = useRouter();
  const [sheets, setSheets] = useState<SheetRecord[]>(initialSheets);
  /** What the form is open for: a new sheet, or the one with this id. */
  const [form, setForm] = useState<"new" | { id: string } | null>(null);
  const editing = form !== null && form !== "new" ? sheets.find((s) => s.id === form.id) : undefined;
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

  const [expandedSheetId, setExpandedSheetId] = useState<string | null>(null);

  // The form, for a new sheet and for an edit
  const [title, setTitle] = useState("");
  const [sheetUrl, setSheetUrl] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState<number>(LEVEL_1);
  const [camp, setCamp] = useState(campStartsOn !== null);
  const [showOptionalProblems, setShowOptionalProblems] = useState(false);
  const [problems, setProblems] = useState<ProblemRow[]>([EMPTY_ROW]);
  /** Problems of the sheet being edited that go when it is saved. */
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
  };

  /** Nothing typed for one sheet may end up in the next. */
  const openForm = (sheet?: SheetRecord) => {
    setTitle(sheet?.title ?? "");
    setSheetUrl((sheet && extractCodeforcesSheetUrl(sheet)) ?? "");
    setDescription(noteFromDescription(sheet?.description));
    if (sheet) setLevel(sheet.level ?? LEVEL_1);
    setCamp(sheet ? sheet.camp : campStartsOn !== null);
    setShowOptionalProblems(false);
    setProblems([EMPTY_ROW]);
    setRemovedIds(new Set());
    setForm(sheet ? { id: sheet.id } : "new");
  };

  // Marking a problem solved is a coach action: pick a trainee, tick on their behalf.
  const roster = useApi<{ users: RosterUser[] }>("/api/users?role=TRAINEE");
  const trainees = useMemo(
    () =>
      (roster.data?.users ?? [])
        .map((u) => ({ id: u.id, name: u.name, cfHandle: u.cfHandle, group: u.squad?.name || "Unassigned" }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [roster.data]
  );
  const [traineeId, setTraineeId] = useState("");
  /** What the picked trainee solved on the open sheet; null while it is not known. */
  const [completedTaskIds, setCompletedTaskIds] = useState<Set<string> | null>(null);
  const [progressFailed, setProgressFailed] = useState(false);
  const [progressRound, setProgressRound] = useState(0);
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);

  useEffect(() => {
    setCompletedTaskIds(null);
    setProgressFailed(false);
    if (!traineeId || !expandedSheetId) return;
    let alive = true;
    fetch(`/api/sheets/${expandedSheetId}/progress?userId=${encodeURIComponent(traineeId)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const d: { completedTaskIds: string[] } = await r.json();
        if (alive) setCompletedTaskIds(new Set(d.completedTaskIds));
      })
      .catch((error) => {
        console.error("Could not load the trainee's marks:", error);
        if (alive) setProgressFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [traineeId, expandedSheetId, progressRound]);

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
        const ids = new Set(prev ?? []);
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
    setProblems((prev) => [...prev, EMPTY_ROW]);
  };

  const handleRemoveProblemRow = (index: number) => {
    setProblems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleProblemChange = (index: number, field: keyof ProblemRow, val: string) => {
    setProblems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: val };

      // Auto-populate title if Codeforces problem URL pasted
      if (field === "problemUrl") {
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

  /** The rows somebody filled in, or null when one is half done. An untouched row is just spare. */
  const readProblemRows = () => {
    const listed = showOptionalProblems
      ? problems.filter((p) => p.title.trim() || p.problemUrl.trim() || p.rating)
      : [];
    const unfinished = listed.find((p) => !p.title.trim() || !p.problemUrl.trim());
    if (unfinished) {
      showFeedback(
        `Problem #${problems.indexOf(unfinished) + 1} needs ${unfinished.title.trim() ? "a link" : "a title"}.`,
        false
      );
      return null;
    }
    return listed.map((p) => ({
      title: p.title.trim(),
      problemUrl: p.problemUrl.trim(),
      platform: "CODEFORCES",
      rating: p.rating ? Number(p.rating) : undefined,
    }));
  };

  const handleSaveSheet = async (sheet: SheetRecord) => {
    if (!title.trim() || isSubmitting) return;
    const link = sheetUrl.trim();
    const linkChanged = link !== (extractCodeforcesSheetUrl(sheet) ?? "");
    if (linkChanged && !parseContestLink(link)) {
      showFeedback("Paste the link of a Codeforces contest, gym or group contest.", false);
      return;
    }
    const addTasks = readProblemRows();
    if (!addTasks) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/sheets/${sheet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: describeSheet(description, link),
          level,
          camp,
          addTasks,
          removeTaskIds: [...removedIds],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(apiErrorMessage(data, "The sheet was not saved.", { ...FIELD_NAMES, addTasks: "Problems" }), false);
        return;
      }
      const saved: SheetRecord = data.sheet;
      setSheets((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      setForm(null);
      router.refresh();
      showFeedback(
        linkChanged
          ? `Saved "${saved.title}". Press Import to add the problems of its new link.`
          : `Saved "${saved.title}".`
      );
    } catch {
      showFeedback("Network error saving the sheet. Nothing was saved.", false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateSheet = async () => {
    if (!title.trim() || isSubmitting) return;

    const contest = parseContestLink(sheetUrl);
    if (!contest) {
      showFeedback("Paste the link of a Codeforces contest, gym or group contest.", false);
      return;
    }

    const listed = readProblemRows();
    if (!listed) return;

    setIsSubmitting(true);
    try {
      const cleanSheetUrl = sheetUrl.trim();
      const payload = {
        title: title.trim(),
        description: describeSheet(description, cleanSheetUrl),
        level,
        camp,
        tasks: listed,
      };

      const res = await fetch("/api/sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(
          apiErrorMessage(data, "The sheet was not created.", { ...FIELD_NAMES, tasks: "Problems" }),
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
        camp: data.sheet.camp,
        tasks: data.sheet.tasks,
      };

      // A list written by hand stands for the whole contest, except a group's: those problems
      // are ticked from the contest itself, so they always come in.
      let createFeedback = `Sheet "${newSheet.title}" is ready.`;
      let createOk = true;
      if (contest.inGroup || listed.length === 0) {
        try {
          const imp = await runImport(newSheet.id, cleanSheetUrl);
          if (imp.tasks.length > 0) {
            newSheet.tasks = [...(newSheet.tasks ?? []), ...imp.tasks];
          }
          createFeedback = `Sheet "${newSheet.title}" is ready with ${problemCount(imp.imported)} from the contest.`;
        } catch (err) {
          createOk = false;
          createFeedback = `Sheet "${newSheet.title}" was created, but importing its problems failed: ${err instanceof Error ? err.message : "unknown error"}. Retry with the Import button.`;
        }
      }

      setSheets((prev) => [newSheet, ...prev]);
      setExpandedSheetId(newSheet.id);
      setForm(null);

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
      const imp = await runImport(sheet.id, url);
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
        `Link added to "${sheet.title}" with ${problemCount(imp.imported)}${imp.skipped > 0 ? ` (${imp.skipped} already there)` : ""}.`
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
      const imp = await runImport(sheet.id, url);
      setSheets((prev) =>
        prev.map((s) =>
          s.id === sheet.id ? { ...s, tasks: [...(s.tasks ?? []), ...imp.tasks] } : s
        )
      );
      setExpandedSheetId(sheet.id);
      router.refresh();
      showFeedback(
        imp.imported > 0
          ? `Added ${problemCount(imp.imported)} to "${sheet.title}"${imp.skipped > 0 ? ` (${imp.skipped} already there)` : ""}.`
          : `"${sheet.title}" already has all ${problemCount(imp.total)} of the link.`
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
    taskCount: number
  ) => {
    // The sheet row is hard-deleted and its tasks + every trainee's progress on
    // them cascade with it, so the warning has to say exactly that.
    const confirmed = await confirmAction({
      title: `Delete "${sheetTitle}"?`,
      body: `This removes ${problemCount(taskCount)} and every trainee's completion record on them. XP already awarded stays. This cannot be undone.`,
      action: "Delete sheet",
    });
    if (!confirmed) return;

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
    <SettingsPanel>
      <SectionHeader
        icon={FileSpreadsheet}
        title="Sheets"
        subtitle="Codeforces problem sheets for each level."
        actions={
          !form && (
            <Button
              variant="primaryBlue"
              size="sm"
              onClick={() => openForm()}
            >
              <Plus className="h-3.5 w-3.5" />
              Add sheet
            </Button>
          )
        }
      />

      {feedback && (
        <Toast
          variant={feedback.ok ? "success" : "error"}
          onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      {(form === "new" || editing) && (
        <EditorPanel
          key={editing?.id ?? "new"}
          title={editing ? `Edit ${editing.title}` : "New sheet"}
          onClose={() => setForm(null)}
        >
          <Form
            onSubmit={(e) => {
              e.preventDefault();
              void (editing ? handleSaveSheet(editing) : handleCreateSheet());
            }}
            className="space-y-4 text-xs"
          >
            <div className={cn("grid grid-cols-1 gap-3 text-xs", campStartsOn ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
              <FormField label="Title">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Sheet #1 (Data types - Conditions)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </FormField>

              <FormField
                label="Level"
                hint={editing ? "Only groups of this level see the sheet. XP already earned stays." : undefined}
              >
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

              {campStartsOn && <SeasonField value={camp} onChange={setCamp} campStartsOn={campStartsOn} />}
            </div>

            <FormField
              label="Codeforces link"
              hint={
                editing
                  ? "A new link does not change the problems below: import it after saving."
                  : "A contest, gym or group contest."
              }
            >
              <Input
                type="url"
                required={!editing || extractCodeforcesSheetUrl(editing) !== null}
                placeholder="https://codeforces.com/group/<groupHandle>/contest/<contestId>"
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                className="font-mono text-xs"
              />
            </FormField>

            <FormField label="Description (optional)">
              <Input
                type="text"
                placeholder="e.g. Mandatory weekly practice. Solve all A-E problems on Codeforces."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </FormField>

            {editing && !!editing.tasks?.length && (
              <div className="space-y-1">
                <span className="font-bold text-gray-800 dark:text-gray-200">
                  Problems ({editing.tasks.length - removedIds.size})
                </span>
                <ul className="max-h-60 divide-y divide-gray-200 overflow-y-auto pr-1 dark:divide-zinc-800">
                  {editing.tasks.map((task) => {
                    const removed = removedIds.has(task.id);
                    return (
                      <li key={task.id} className="flex items-center justify-between gap-3 py-1">
                        <span
                          className={cn(
                            "min-w-0 truncate",
                            removed
                              ? "text-gray-600 line-through dark:text-gray-400"
                              : "font-semibold text-gray-900 dark:text-gray-100"
                          )}
                        >
                          {task.title}
                        </span>
                        <RowAction
                          icon={removed ? Undo2 : Trash2}
                          label={`${removed ? "Keep" : "Remove"} ${task.title}`}
                          tone={removed ? "default" : "danger"}
                          onClick={() =>
                            setRemovedIds((prev) => {
                              const ids = new Set(prev);
                              if (!ids.delete(task.id)) ids.add(task.id);
                              return ids;
                            })
                          }
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowOptionalProblems(!showOptionalProblems)}
                className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer hover:bg-transparent justify-start h-auto p-0"
              >
                <span>{showOptionalProblems
                    ? "Hide the problem list"
                    : editing
                      ? "Add problems by hand"
                      : "List the problems by hand"}</span>
              </Button>
            </div>

            {showOptionalProblems && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-200">
                    {editing ? "New problems" : "Problems"}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleAddProblemRow}
                    className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer hover:bg-transparent h-auto p-0"
                  >
                    + Add row
                  </Button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto p-1">
                  {problems.map((p, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs"
                    >
                      <div className="sm:col-span-1 text-center font-mono text-gray-500 dark:text-gray-400 font-bold">
                        #{idx + 1}
                      </div>

                      <div className="sm:col-span-4">
                        <Input
                          type="text"
                          aria-label={`Title of problem ${idx + 1}`}
                          placeholder="Problem Title (e.g. Watermelon)"
                          value={p.title}
                          onChange={(e) => handleProblemChange(idx, "title", e.target.value)}
                          className="h-8 border-gray-300 bg-white dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <Input
                          type="url"
                          aria-label={`Link of problem ${idx + 1}`}
                          placeholder="https://codeforces.com/problemset/problem/..."
                          value={p.problemUrl}
                          onChange={(e) => handleProblemChange(idx, "problemUrl", e.target.value)}
                          className="h-8 border-gray-300 bg-white font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-900"
                        />
                      </div>

                      <div className="sm:col-span-1">
                        <Input
                          type="number"
                          aria-label={`Rating of problem ${idx + 1}`}
                          placeholder="Rating"
                          value={p.rating}
                          onChange={(e) => handleProblemChange(idx, "rating", e.target.value)}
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
                            aria-label={`Remove problem ${idx + 1}`}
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
              onCancel={() => setForm(null)}
              submitLabel={
                editing ? (isSubmitting ? "Saving..." : "Save changes") : isSubmitting ? "Creating..." : "Create sheet"
              }
              busy={isSubmitting}
            />
          </Form>
        </EditorPanel>
      )}

      {sheets.length > 0 && (
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <SegmentedToggle<"all" | number>
            ariaLabel="Filter sheets by level"
            value={levelFilter}
            onChange={setLevelFilter}
            options={[
              { value: "all", label: "All" },
              ...AUTHORABLE_LEVELS.map((lvl) => ({ value: lvl, label: levelBadgeLabel(lvl) })),
            ]}
          />
          <SearchInput
            value={sheetQuery}
            onChange={setSheetQuery}
            placeholder="Search sheets"
            className="w-full sm:w-60"
          />
        </div>
      )}

      {sheets.length === 0 ? (
        <EmptyState icon={FileSpreadsheet} title="No sheets yet" hint="Add the first one with Add sheet." />
      ) : filteredSheets.length === 0 ? (
        <EmptyState
          icon={FileSpreadsheet}
          title="No sheet matches this filter"
          hint="Pick another level or clear the search."
        />
      ) : (
        <SettingsList>
          {filteredSheets.map((sheet) => {
            const isExpanded = expandedSheetId === sheet.id;
            const taskCount = sheet.tasks?.length || 0;
            const cfSheetUrl = extractCodeforcesSheetUrl(sheet);
            const isImporting = importingSheetId === sheet.id;
            const note = noteFromDescription(sheet.description);

            return (
              <SettingsRow
                key={sheet.id}
                title={sheet.title}
                badges={
                  <>
                    <StatusPill color="teal">
                      {typeof sheet.level === "number" ? `Level ${sheet.level}` : "No level"}
                    </StatusPill>
                    {campStartsOn && <SeasonPill camp={sheet.camp} />}
                  </>
                }
                meta={
                  <>
                    <span className="shrink-0">
                      {problemCount(taskCount)}
                    </span>
                    {note && <span className="line-clamp-1">· {note}</span>}
                  </>
                }
                actions={
                  <>
                    {cfSheetUrl ? (
                      <RowLink icon={ExternalLink} label={`Open ${sheet.title} on Codeforces`} href={cfSheetUrl} />
                    ) : (
                      <RowAction
                        icon={Link2}
                        label={`Add a link to ${sheet.title}`}
                        onClick={() => {
                          setLinkInputSheetId(sheet.id);
                          setLinkInputValue("");
                        }}
                      />
                    )}
                    {cfSheetUrl && parseContestLink(cfSheetUrl) && (
                      <RowAction
                        icon={Download}
                        label={`Import problems of ${sheet.title}`}
                        busy={isImporting}
                        onClick={() => handleImportProblems(sheet)}
                      />
                    )}
                    <RowAction icon={Pencil} label={`Edit ${sheet.title}`} onClick={() => openForm(sheet)} />
                    <RowAction
                      icon={Trash2}
                      label={`Delete ${sheet.title}`}
                      tone="danger"
                      busy={deletingSheetId === sheet.id}
                      onClick={() => handleDeleteSheet(sheet.id, sheet.title, taskCount)}
                    />
                    {taskCount > 0 && (
                      <RowAction
                        icon={isExpanded ? ChevronUp : ChevronDown}
                        label={`${isExpanded ? "Hide" : "Show"} the problems of ${sheet.title}`}
                        expanded={isExpanded}
                        onClick={() => toggleExpand(sheet.id)}
                      />
                    )}
                  </>
                }
              >
                {linkInputSheetId === sheet.id && !cfSheetUrl && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Input
                      type="url"
                      value={linkInputValue}
                      onChange={(e) => setLinkInputValue(e.target.value)}
                      placeholder="https://codeforces.com/group/<groupHandle>/contest/<contestId>"
                      aria-label={`Codeforces link of ${sheet.title}`}
                      className="h-8 min-w-[200px] flex-1 font-mono text-[11px]"
                      autoFocus
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="primaryBlue"
                      disabled={isImporting || !linkInputValue.trim()}
                      onClick={() => handleAddLinkAndImport(sheet)}
                    >
                      {isImporting ? "Importing..." : "Save & import"}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setLinkInputSheetId(null)}>
                      Cancel
                    </Button>
                  </div>
                )}

                {isExpanded && taskCount > 0 && (
                  <div className="mt-3 space-y-3 rounded-2xl bg-gray-500/[0.06] p-4 dark:bg-white/[0.04]">
                    {roster.failed && !roster.data ? (
                      <LoadFailed what="The trainees" onRetry={roster.refetch} className="p-2" />
                    ) : (
                      <TraineePicker
                        trainees={trainees}
                        value={traineeId}
                        onChange={setTraineeId}
                        // A tick on its way belongs to the trainee it was made for.
                        disabled={togglingTaskId !== null}
                        size="sm"
                        placeholder="Pick a trainee to tick problems for"
                      />
                    )}
                    {progressFailed && (
                      <LoadFailed
                        what="This trainee's marks"
                        onRetry={() => setProgressRound((n) => n + 1)}
                        className="p-2"
                      />
                    )}

                    <ul className="divide-y divide-gray-200 dark:divide-zinc-800">
                      {sheet.tasks?.map((task, idx) => {
                        // Codeforces problems are only ever marked by the handle sync;
                        // group/imported (INTERNAL) ones are what a coach can tick.
                        const isCodeforcesTask = task.platform === "CODEFORCES";
                        const isSolved = completedTaskIds?.has(task.id) ?? false;
                        return (
                          <li
                            key={task.id || idx}
                            className="flex min-w-0 items-center justify-between gap-3 py-2 text-xs"
                          >
                            <button
                              type="button"
                              // Until his marks are here, a press could undo one nobody can see.
                              disabled={isCodeforcesTask || !completedTaskIds || togglingTaskId === task.id}
                              onClick={() => handleMarkSolved(sheet, task.id, !isSolved)}
                              title={
                                isCodeforcesTask
                                  ? "Read from Codeforces, not ticked by hand"
                                  : isSolved
                                    ? "Mark unsolved"
                                    : "Mark solved for the selected trainee"
                              }
                              aria-pressed={isSolved}
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-default"
                            >
                              {isSolved ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                              ) : (
                                <Circle className="h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500" />
                              )}
                              <span className="truncate font-semibold text-gray-900 dark:text-gray-100">
                                {task.title}
                              </span>
                            </button>

                            {task.rating && (
                              <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
                                {task.rating}
                              </span>
                            )}
                            <a
                              href={task.problemUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              aria-label={`Open ${task.title} on Codeforces`}
                              className="cf-nav-tab shrink-0 text-gray-500 hover:text-sky-700 dark:text-gray-400 dark:hover:text-sky-300"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </SettingsRow>
            );
          })}
        </SettingsList>
      )}
    </SettingsPanel>
  );
}
