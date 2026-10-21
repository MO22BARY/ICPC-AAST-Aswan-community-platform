// src/components/dashboard/AdminAnnouncementsManager.tsx
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CommunityAnnouncement, useRealtimeAnnouncements } from "@/lib/announcements-store";
import {
  Megaphone,
  Plus,
  Pin,
  Trash2,
  Edit2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { ChoiceInput } from "@/components/forms/choice-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";

export function AdminAnnouncementsManager() {
  const router = useRouter();
  const { announcements, refetch } = useRealtimeAnnouncements();
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CommunityAnnouncement["category"]>("ANNOUNCEMENT");
  const [author, setAuthor] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [actionLabel, setActionLabel] = useState("");
  const [actionTab, setActionTab] = useState("");

  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
    if (ok) setTimeout(() => setFeedback(null), 3000);
  };

  // Zod flatten() shape from /api/announcements: { formErrors, fieldErrors }.
  const getApiError = (data: unknown) => {
    const error = (data as { error?: unknown })?.error as
      | { formErrors?: string[]; fieldErrors?: Record<string, string[]> }
      | string
      | undefined;
    if (typeof error === "string") return error;
    if (Array.isArray(error?.formErrors) && error.formErrors.length > 0) {
      return error.formErrors.join(" ");
    }
    const fieldErrors = error?.fieldErrors;
    if (fieldErrors && typeof fieldErrors === "object") {
      const labels: Record<string, string> = {
        title: "Title",
        category: "Category",
        author: "Author",
        content: "Message",
      };
      const [field, messages] = Object.entries(fieldErrors).find(
        ([, value]) => Array.isArray(value) && value.length > 0
      ) ?? [];
      if (field && Array.isArray(messages)) {
        return `${labels[field] ?? field}: ${messages.join(" ")}`;
      }
    }
    return "The announcement could not be saved.";
  };

  const handleStartCreate = () => {
    setEditingId(null);
    setTitle("");
    setCategory("ANNOUNCEMENT");
    setAuthor("");
    setContent("");
    setIsPinned(false);
    setActionLabel("");
    setActionTab("");
    setIsCreating(true);
  };

  const handleStartEdit = (ann: CommunityAnnouncement) => {
    setEditingId(ann.id);
    setTitle(ann.title);
    setCategory(ann.category);
    setAuthor(ann.author);
    setContent(ann.content);
    setIsPinned(!!ann.isPinned);
    setActionLabel(ann.actionLabel || "");
    setActionTab(ann.actionTab || "");
    setIsCreating(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    const fields = {
      title: title.trim(),
      category,
      author: author.trim() || undefined,
      content: content.trim(),
      isPinned,
      actionLabel: actionLabel.trim() || undefined,
      actionTab: actionTab.trim() || undefined,
    };

    const response = await fetch("/api/announcements", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingId ? { id: editingId, ...fields } : fields),
    });

    if (!response.ok) {
      showFeedback(getApiError(await response.json().catch(() => ({}))), false);
      return;
    }

    router.refresh();
    refetch();
    setIsCreating(false);
    setEditingId(null);
    showFeedback(editingId ? "Announcement updated." : "Announcement published to the feed.");
  };

  const handleDelete = async (id: string, annTitle: string) => {
    if (!confirm(`Delete announcement "${annTitle}"?`)) return;
    const response = await fetch(`/api/announcements?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) {
      showFeedback("Announcement deletion failed. The database was not changed.", false);
      return;
    }
    router.refresh();
    refetch();
    showFeedback("Announcement removed.");
  };

  const handleTogglePin = async (ann: CommunityAnnouncement) => {
    const response = await fetch("/api/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ann.id, isPinned: !ann.isPinned }),
    });
    if (!response.ok) {
      showFeedback("Announcement update failed. The database was not changed.", false);
      return;
    }
    router.refresh();
    refetch();
  };

  return (
    <div className="space-y-3 font-sans">
      <SectionHeader
        icon={Megaphone}
        title={`Announcements (${announcements.length})`}
        actions={
          !isCreating && (
            <Button variant="primaryBlue" size="sm" onClick={handleStartCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Announcement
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

      {isCreating && (
        <EditorPanel
          title={editingId ? "Edit Announcement" : "Create New Announcement"}
          onClose={() => setIsCreating(false)}
        >
          <Form onSubmit={handleSave} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Title">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Next Lab Session in Room 101"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </FormField>

              <FormField label="Category">
                <Select value={category} onValueChange={(v) => setCategory(v as CommunityAnnouncement["category"])}>
                  <SelectTrigger className="h-9 font-bold text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ANNOUNCEMENT">ANNOUNCEMENT</SelectItem>
                    <SelectItem value="LAB SCHEDULE">LAB SCHEDULE</SelectItem>
                    <SelectItem value="XP LEADERBOARD">XP LEADERBOARD</SelectItem>
                    <SelectItem value="CONTEST">CONTEST</SelectItem>
                    <SelectItem value="WORKSHOP">WORKSHOP</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <FormField label="Content / Message">
              <Textarea
                required
                rows={3}
                placeholder="Write the announcement details..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </FormField>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-2 dark:border-zinc-800">
              <label className="flex cursor-pointer items-center gap-1.5 font-medium text-gray-700 dark:text-gray-300">
                <ChoiceInput
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  controlClassName="rounded text-sky-600 cursor-pointer"
                />
                <Pin className="h-3.5 w-3.5 text-amber-500" />
                <span>Pin at top of feed</span>
              </label>

              <EditorActions
                onCancel={() => setIsCreating(false)}
                submitLabel={editingId ? "Save Changes" : "Post Announcement"}
              />
            </div>
          </Form>
        </EditorPanel>
      )}

      <div className="space-y-2">
        {announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No announcements"
            hint="Use New Announcement to post the first update."
            className="rounded border border-dashed border-gray-300 dark:border-zinc-700"
          />
        ) : (
          announcements.map((ann) => (
            <div
              key={ann.id}
              className={`rounded-lg border bg-white p-3.5 transition-colors dark:bg-zinc-900 ${
                ann.isPinned
                  ? "border-amber-300 bg-amber-50/15 dark:border-amber-800/80 dark:bg-amber-950/10"
                  : "border-gray-200 dark:border-zinc-800"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {ann.isPinned && (
                    <StatusPill color="amber" icon={<Pin className="h-2.5 w-2.5" />}>
                      Pinned
                    </StatusPill>
                  )}
                  <StatusPill color="sky">{ann.category}</StatusPill>
                  <h3 className="truncate text-xs font-bold text-gray-900 dark:text-gray-100 sm:text-sm">
                    {ann.title}
                  </h3>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleTogglePin(ann)}
                    title={ann.isPinned ? "Unpin" : "Pin"}
                    aria-label={ann.isPinned ? "Unpin announcement" : "Pin announcement"}
                    className={`h-7 w-7 hover:bg-gray-100 dark:hover:bg-zinc-800 ${
                      ann.isPinned ? "text-amber-600 dark:text-amber-400" : "text-gray-400"
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleStartEdit(ann)}
                    title="Edit"
                    aria-label="Edit announcement"
                    className="h-7 w-7 text-gray-500 hover:bg-gray-100 hover:text-sky-600 dark:hover:bg-zinc-800 dark:hover:text-sky-400"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(ann.id, ann.title)}
                    title="Delete"
                    aria-label="Delete announcement"
                    className="h-7 w-7 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <p className="mt-1.5 line-clamp-2 text-xs text-gray-600 dark:text-gray-400">
                {ann.content}
              </p>

              <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-gray-400">
                <span>By {ann.author}</span>
                <span>{ann.date}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
