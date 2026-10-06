// src/components/dashboard/AdminAnnouncementsManager.tsx
"use client";

import React, { useState, useEffect } from "react";
import {
  CommunityAnnouncement,
  getStoredAnnouncements,
  addStoredAnnouncement,
  updateStoredAnnouncement,
  deleteStoredAnnouncement,
} from "@/lib/announcements-store";
import {
  Megaphone,
  Plus,
  Pin,
  Trash2,
  Edit2,
  CheckCircle2,
  Eye,
  Sparkles,
  ArrowRight,
  X,
} from "lucide-react";
import Link from "next/link";

export function AdminAnnouncementsManager() {
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CommunityAnnouncement["category"]>("ANNOUNCEMENT");
  const [author, setAuthor] = useState("Eng. Ziad El-Sayed");
  const [location, setLocation] = useState("AASTMT Aswan Campus");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [actionLabel, setActionLabel] = useState("");
  const [actionTab, setActionTab] = useState("");

  const refresh = () => {
    setAnnouncements(getStoredAnnouncements());
  };

  useEffect(() => {
    refresh();
    const handleUpdate = () => refresh();
    window.addEventListener("aswan_announcements_changed", handleUpdate);
    return () => window.removeEventListener("aswan_announcements_changed", handleUpdate);
  }, []);

  const handleStartCreate = () => {
    setEditingId(null);
    setTitle("");
    setCategory("ANNOUNCEMENT");
    setAuthor("Eng. Ziad El-Sayed");
    setLocation("AASTMT Aswan Campus");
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
    setLocation(ann.location || "AASTMT Aswan Campus");
    setContent(ann.content);
    setIsPinned(!!ann.isPinned);
    setActionLabel(ann.actionLabel || "");
    setActionTab(ann.actionTab || "");
    setIsCreating(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    if (editingId) {
      updateStoredAnnouncement(editingId, {
        title: title.trim(),
        category,
        author: author.trim(),
        location: location.trim(),
        content: content.trim(),
        isPinned,
        actionLabel: actionLabel.trim() || undefined,
        actionTab: actionTab.trim() || undefined,
      });
      setFeedback("Announcement successfully updated and published to Home feed!");
    } else {
      addStoredAnnouncement({
        title: title.trim(),
        category,
        author: author.trim(),
        location: location.trim(),
        content: content.trim(),
        isPinned,
        actionLabel: actionLabel.trim() || undefined,
        actionTab: actionTab.trim() || undefined,
      });
      setFeedback("New announcement published live to the Home feed!");
    }

    setIsCreating(false);
    setEditingId(null);
    refresh();
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleDelete = (id: string, annTitle: string) => {
    if (!confirm(`Delete announcement "${annTitle}"?`)) return;
    deleteStoredAnnouncement(id);
    refresh();
    setFeedback("Announcement removed from Home feed.");
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleTogglePin = (ann: CommunityAnnouncement) => {
    updateStoredAnnouncement(ann.id, { isPinned: !ann.isPinned });
    refresh();
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-blue-50/50 dark:bg-zinc-800/50 border border-blue-200 dark:border-zinc-700">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded bg-blue-600 text-white shadow-xs">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-gray-900 dark:text-gray-100">
              Community Announcements &amp; Broadcasts
            </h2>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              Publish news, schedule changes, and contest updates directly to the Home page main stream.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-zinc-700 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View Home Feed</span>
          </Link>

          {!isCreating && (
            <button
              onClick={handleStartCreate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Announcement</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 font-mono">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Create / Edit Form Card */}
      {isCreating && (
        <form
          onSubmit={handleSave}
          className="p-5 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-900 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b pb-3 border-gray-200 dark:border-zinc-800">
            <span className="font-bold text-sm text-gray-900 dark:text-gray-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <span>{editingId ? "Edit Community Announcement" : "Create New Community Announcement"}</span>
            </span>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">Announcement Title:</label>
              <input
                type="text"
                required
                placeholder="e.g. ECPC 2026 Season Kickoff & Lab Schedule"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-sans"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">Category Tag:</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full px-3 py-2 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-mono font-bold"
              >
                <option value="ANNOUNCEMENT">ANNOUNCEMENT</option>
                <option value="LAB SCHEDULE">LAB SCHEDULE</option>
                <option value="XP LEADERBOARD">XP LEADERBOARD</option>
                <option value="CONTEST">CONTEST</option>
                <option value="WORKSHOP">WORKSHOP</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">Author / Speaker:</label>
              <input
                type="text"
                required
                placeholder="e.g. Eng. Ziad El-Sayed or Training Committee"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-3 py-2 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-sans"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-700 dark:text-gray-300">Location / Context:</label>
              <input
                type="text"
                placeholder="e.g. Room 201 (Lab C) or AASTMT Aswan Campus"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-sans"
              />
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-bold text-gray-700 dark:text-gray-300">Announcement Body (Markdown Supported):</label>
            <textarea
              required
              rows={4}
              placeholder="Write the full announcement message for trainees..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 font-sans"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center text-xs pt-1">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="pinCheckbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="rounded text-blue-600 cursor-pointer"
              />
              <label htmlFor="pinCheckbox" className="font-bold text-gray-700 dark:text-gray-300 cursor-pointer flex items-center gap-1">
                <Pin className="w-3.5 h-3.5 text-amber-500" />
                <span>Pin at top of feed</span>
              </label>
            </div>

            <div>
              <input
                type="text"
                placeholder="Optional CTA (e.g. View Scoreboard)"
                value={actionLabel}
                onChange={(e) => setActionLabel(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 text-xs"
              />
            </div>

            <div>
              <select
                value={actionTab}
                onChange={(e) => setActionTab(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-gray-100 text-xs"
              >
                <option value="">No Button Action</option>
                <option value="SCOREBOARD">Link to SCOREBOARD Tab</option>
                <option value="ATTENDANCE">Link to ATTENDANCE Tab</option>
                <option value="DAILY_PUZZLE">Link to DAILY PUZZLE Tab</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-3.5 py-1.5 rounded border border-gray-300 dark:border-zinc-700 text-gray-700 dark:text-gray-300 text-xs font-semibold hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {editingId ? "Save Changes" : "Publish Announcement"}
            </button>
          </div>
        </form>
      )}

      {/* Announcements List Table / Cards */}
      <div className="space-y-3">
        {announcements.length === 0 ? (
          <div className="p-8 text-center rounded border border-dashed border-gray-300 dark:border-zinc-700 text-gray-500 text-xs">
            No announcements published yet. Click &quot;New Announcement&quot; to post your first update!
          </div>
        ) : (
          announcements.map((ann) => (
            <div
              key={ann.id}
              className={`p-4 rounded-lg border bg-white dark:bg-zinc-900 shadow-2xs transition-all ${
                ann.isPinned
                  ? "border-amber-300 dark:border-amber-800/80 bg-amber-50/20 dark:bg-amber-950/10"
                  : "border-gray-200 dark:border-zinc-800"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-zinc-800/80 pb-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  {ann.isPinned && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 font-mono">
                      <Pin className="w-3 h-3 text-amber-600" />
                      <span>PINNED</span>
                    </span>
                  )}
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-mono">
                    {ann.category}
                  </span>
                  <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">
                    {ann.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => handleTogglePin(ann)}
                    title={ann.isPinned ? "Unpin from top" : "Pin at top"}
                    className={`p-1.5 rounded hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors ${
                      ann.isPinned ? "text-amber-600" : "text-gray-400"
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleStartEdit(ann)}
                    title="Edit announcement"
                    className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-zinc-800 text-gray-500 hover:text-blue-600 transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(ann.id, ann.title)}
                    title="Delete announcement"
                    className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-gray-400 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-line">
                {ann.content}
              </div>

              <div className="mt-3 pt-2 border-t border-gray-100 dark:border-zinc-800/60 flex items-center justify-between text-[11px] text-gray-500 font-mono">
                <div>
                  <span>Author: <strong>{ann.author}</strong></span>
                  {ann.location && <span className="hidden sm:inline"> • {ann.location}</span>}
                </div>
                <div>{ann.date}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
