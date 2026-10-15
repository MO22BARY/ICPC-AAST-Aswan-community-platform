// src/components/dashboard/AdminAnnouncementsManager.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CommunityAnnouncement, useRealtimeAnnouncements } from "@/lib/announcements-store";
import {
  Megaphone,
  Plus,
  Pin,
  Trash2,
  Edit2,
  CheckCircle2,
  X,
  Radio,
} from "lucide-react";

export function AdminAnnouncementsManager() {
  const router = useRouter();
  const { announcements, isSyncing } = useRealtimeAnnouncements();
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CommunityAnnouncement["category"]>("ANNOUNCEMENT");
  const [author, setAuthor] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [actionLabel, setActionLabel] = useState("");
  const [actionTab, setActionTab] = useState("");

  const getApiError = (data: any) => {
    if (typeof data?.error === "string") return data.error;
    const formErrors = data?.error?.formErrors;
    if (Array.isArray(formErrors) && formErrors.length > 0) return formErrors.join(" ");
    const fieldErrors = data?.error?.fieldErrors;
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    if (editingId) {
      const response = await fetch("/api/announcements", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingId,
        title: title.trim(),
        category,
        author: author.trim() || undefined,
        content: content.trim(),
        isPinned,
        actionLabel: actionLabel.trim() || undefined,
        actionTab: actionTab.trim() || undefined,
        }),
      });
      if (!response.ok) {
        setFeedback(getApiError(await response.json().catch(() => ({}))));
        return;
      }
      setFeedback("Announcement updated and live on Feed!");
    } else {
      const response = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
        title: title.trim(),
        category,
        author: author.trim() || undefined,
        content: content.trim(),
        isPinned,
        actionLabel: actionLabel.trim() || undefined,
        actionTab: actionTab.trim() || undefined,
        }),
      });
      if (!response.ok) {
        setFeedback(getApiError(await response.json().catch(() => ({}))));
        return;
      }
      setFeedback("Announcement published live to Feed!");
    }

    router.refresh();
    setIsCreating(false);
    setEditingId(null);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleDelete = async (id: string, annTitle: string) => {
    if (!confirm(`Delete announcement "${annTitle}"?`)) return;
    const response = await fetch(`/api/announcements?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) {
      setFeedback("Announcement deletion failed. The database was not changed.");
      return;
    }
    router.refresh();
    setFeedback("Announcement removed.");
    setTimeout(() => setFeedback(null), 2500);
  };

  const handleTogglePin = async (ann: CommunityAnnouncement) => {
    const response = await fetch("/api/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ann.id, isPinned: !ann.isPinned }),
    });
    if (!response.ok) {
      setFeedback("Announcement update failed. The database was not changed.");
      return;
    }
    router.refresh();
  };

  return (
    <div className="space-y-3 font-sans">
      {/* Sleek Top Bar */}
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100">
            Announcements ({announcements.length})
          </h2>
          <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800">
            <Radio className="w-2.5 h-2.5 animate-pulse" />
            <span>Live DB Sync</span>
          </span>
        </div>

        {!isCreating && (
          <button
            onClick={handleStartCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Announcement</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className="p-2.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Simple Create / Edit Form */}
      {isCreating && (
        <form
          onSubmit={handleSave}
          className="p-4 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-900 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-gray-200 dark:border-zinc-800">
            <span className="font-bold text-xs text-gray-900 dark:text-gray-100">
              {editingId ? "Edit Announcement" : "Create New Announcement"}
            </span>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Next Lab Session in Room 101"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-bold"
              >
                <option value="ANNOUNCEMENT">ANNOUNCEMENT</option>
                <option value="LAB SCHEDULE">LAB SCHEDULE</option>
                <option value="XP LEADERBOARD">XP LEADERBOARD</option>
                <option value="CONTEST">CONTEST</option>
                <option value="WORKSHOP">WORKSHOP</option>
              </select>
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-semibold text-gray-700 dark:text-gray-300">Content / Message</label>
            <textarea
              required
              rows={3}
              placeholder="Write the announcement details..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-2 border-t border-gray-100 dark:border-zinc-800">
            <label className="flex items-center gap-1.5 cursor-pointer text-gray-700 dark:text-gray-300 font-medium">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="rounded text-blue-600 cursor-pointer"
              />
              <Pin className="w-3.5 h-3.5 text-amber-500" />
              <span>Pin at top of feed</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="px-3 py-1 rounded border border-gray-300 dark:border-zinc-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                {editingId ? "Save Changes" : "Post Announcement"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Announcements List */}
      <div className="space-y-2">
        {announcements.length === 0 ? (
          <div className="p-6 text-center rounded border border-dashed border-gray-300 dark:border-zinc-700 text-gray-500 text-xs">
            No announcements. Click &quot;New Announcement&quot; to post your first update!
          </div>
        ) : (
          announcements.map((ann) => (
            <div
              key={ann.id}
              className={`p-3.5 rounded-lg border bg-white dark:bg-zinc-900 shadow-2xs transition-[color,background-color,border-color,box-shadow,transform] ${
                ann.isPinned
                  ? "border-amber-300 dark:border-amber-800/80 bg-amber-50/15 dark:bg-amber-950/10"
                  : "border-gray-200 dark:border-zinc-800"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap min-w-0">
                  {ann.isPinned && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-mono">
                      <Pin className="w-2.5 h-2.5 text-amber-600" />
                      <span>PIN</span>
                    </span>
                  )}
                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-mono">
                    {ann.category}
                  </span>
                  <h3 className="text-xs sm:text-sm font-bold text-gray-900 dark:text-gray-100 truncate">
                    {ann.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleTogglePin(ann)}
                    title={ann.isPinned ? "Unpin" : "Pin"}
                    className={`p-1 rounded hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors ${
                      ann.isPinned ? "text-amber-600" : "text-gray-400"
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleStartEdit(ann)}
                    title="Edit"
                    className="p-1 rounded hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 hover:text-blue-600 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(ann.id, ann.title)}
                    title="Delete"
                    className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-gray-400 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-1.5 text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                {ann.content}
              </p>

              <div className="mt-2 text-[10px] text-gray-400 font-mono flex items-center justify-between">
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
