// src/components/dashboard/AdminAnnouncementsManager.tsx
"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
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
import { activeMention, applyMention } from "@/lib/mentions";
import type { AccountRecord } from "@/components/dashboard/AdminAccountsManager";
import { apiErrorMessage } from "@/lib/api-error";

// Tabs an announcement button can jump the reader to (see CodeforcesMainStream).
const ACTION_TABS: { value: string; label: string }[] = [
  { value: "", label: "No button" },
  { value: "HOME", label: "Home feed" },
  { value: "SCOREBOARD", label: "Scoreboard" },
  { value: "DAILY_PUZZLE", label: "Daily puzzle" },
  { value: "MY_DASHBOARD", label: "My dashboard" },
  { value: "ATTENDANCE", label: "Attendance" },
];

const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  category: "Category",
  content: "Message",
};

interface AdminAnnouncementsManagerProps {
  /** Every account, so typing "@" can finish a member's username. */
  accounts: AccountRecord[];
}

export function AdminAnnouncementsManager({ accounts }: AdminAnnouncementsManagerProps) {
  const router = useRouter();
  const { announcements, isSyncing, refetch } = useRealtimeAnnouncements();
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<CommunityAnnouncement["category"]>("ANNOUNCEMENT");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [actionLabel, setActionLabel] = useState("");
  const [actionTab, setActionTab] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // The @token under the caret, and where it started, so a pick can splice the
  // username in and hand the caret straight back for the rest of the sentence.
  const [mention, setMention] = useState<{ query: string; from: number } | null>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  // Where the caret belongs once the spliced sentence has been painted. Setting it
  // any earlier — a frame, or the same tick — races React's controlled value and
  // lands the caret inside the username instead of after it.
  const pendingCaret = useRef<number | null>(null);

  useEffect(() => {
    if (pendingCaret.current === null) return;
    const el = messageRef.current;
    const caret = pendingCaret.current;
    pendingCaret.current = null;
    if (!el) return;
    el.focus();
    el.setSelectionRange(caret, caret);
  }, [content]);

  const mentionChoices = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    return accounts
      .filter((a) => a.username.toLowerCase().startsWith(q))
      .sort((a, b) => a.username.length - b.username.length)
      .slice(0, 8);
  }, [accounts, mention]);

  const syncMention = (el: HTMLTextAreaElement) =>
    setMention(activeMention(el.value.slice(0, el.selectionStart ?? el.value.length)));

  const handleContentChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    syncMention(e.target);
  };

  const pickMention = (username: string) => {
    const el = messageRef.current;
    if (!el) return;
    // Splice from the live caret, not from the state that opened the list: if he
    // moved the caret somewhere else first, the stale offset would swallow every
    // word between it and the caret.
    const spliced = applyMention(content, el.selectionStart ?? content.length, username);
    setMention(null);
    if (!spliced) return;
    pendingCaret.current = spliced.caret;
    setContent(spliced.value);
  };

  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
    if (ok) setTimeout(() => setFeedback(null), 3000);
  };

  const handleStartCreate = () => {
    setEditingId(null);
    setTitle("");
    setCategory("ANNOUNCEMENT");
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
    setContent(ann.content);
    setIsPinned(!!ann.isPinned);
    setActionLabel(ann.actionLabel || "");
    setActionTab(ann.actionTab || "");
    setIsCreating(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || isSaving) return;

    setIsSaving(true);
    try {
      const fields = {
        title: title.trim(),
        category,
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
        showFeedback(
          apiErrorMessage(
            await response.json().catch(() => ({})),
            "The announcement could not be saved.",
            FIELD_LABELS
          ),
          false
        );
        return;
      }

      router.refresh();
      refetch();
      setIsCreating(false);
      setEditingId(null);
      showFeedback(editingId ? "Announcement updated." : "Announcement published to the feed.");
    } catch {
      showFeedback("Network error. The announcement was not saved.", false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, annTitle: string) => {
    if (!confirm(`Delete announcement "${annTitle}"?`) || busyId) return;

    setBusyId(id);
    try {
      const response = await fetch(`/api/announcements?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        showFeedback(
          apiErrorMessage(
            await response.json().catch(() => ({})),
            "Announcement deletion failed. The database was not changed."
          ),
          false
        );
        return;
      }
      router.refresh();
      refetch();
      showFeedback("Announcement removed.");
    } catch {
      showFeedback("Network error. The announcement was not deleted.", false);
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePin = async (ann: CommunityAnnouncement) => {
    if (busyId) return;

    setBusyId(ann.id);
    try {
      const response = await fetch("/api/announcements", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ann.id, isPinned: !ann.isPinned }),
      });
      if (!response.ok) {
        showFeedback(
          apiErrorMessage(
            await response.json().catch(() => ({})),
            "Announcement update failed. The database was not changed."
          ),
          false
        );
        return;
      }
      router.refresh();
      refetch();
    } catch {
      showFeedback("Network error. The pin was not changed.", false);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 font-sans">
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

            <FormField
              label="Content / Message"
              hint="Type @ to mention a member — his name shows in the post with his community title."
            >
              <Textarea
                ref={messageRef}
                required
                rows={3}
                placeholder="Write the announcement details..."
                value={content}
                onChange={handleContentChange}
                onSelect={(e) => syncMention(e.currentTarget)}
                onKeyDown={(e) => e.key === "Escape" && setMention(null)}
              />

              {mention && (
                <div
                  role="listbox"
                  aria-label="Members to mention"
                  className="mt-1 max-h-44 overflow-y-auto rounded-md border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {mentionChoices.length === 0 ? (
                    <p className="px-2 py-2 text-xs text-gray-500 dark:text-zinc-500">
                      No member called {mention.query}
                    </p>
                  ) : (
                    mentionChoices.map((account) => (
                      <button
                        key={account.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => pickMention(account.username)}
                        className="flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-xs text-gray-700 hover:bg-sky-50 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <span className="shrink-0 font-mono font-bold">
                          @{account.username}
                        </span>
                        <span className="truncate text-gray-500 dark:text-zinc-500">
                          {account.name}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </FormField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Button label" hint="Optional — adds a call-to-action button to the card.">
                <Input
                  type="text"
                  maxLength={120}
                  placeholder="e.g. Open the sheet"
                  value={actionLabel}
                  onChange={(e) => setActionLabel(e.target.value)}
                />
              </FormField>

              <FormField label="Button opens">
                <Select
                  value={actionTab || "_none"}
                  onValueChange={(v) => setActionTab(v === "_none" ? "" : v)}
                >
                  <SelectTrigger className="h-9 font-bold text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACTION_TABS.map((tab) => (
                      <SelectItem key={tab.value || "_none"} value={tab.value || "_none"}>
                        {tab.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            </div>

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
                busy={isSaving}
              />
            </div>
          </Form>
        </EditorPanel>
      )}

      <div className="space-y-3">
        {announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title={isSyncing ? "Loading announcements" : "No announcements"}
            hint={
              isSyncing
                ? "Reading the community feed…"
                : "Use New Announcement to post the first update."
            }
            className="rounded-xl border border-dashed border-gray-300 dark:border-zinc-700"
          />
        ) : (
          announcements.map((ann) => (
            <div
              key={ann.id}
              className={`rounded-xl border bg-white p-4 transition-colors dark:bg-zinc-900 ${
                ann.isPinned
                  ? "border-amber-300 bg-amber-50/15 dark:border-amber-800/80 dark:bg-amber-950/10"
                  : "border-gray-200 dark:border-zinc-800"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {ann.isPinned && (
                    <StatusPill color="amber" className="shrink-0 whitespace-nowrap" icon={<Pin className="h-2.5 w-2.5" />}>
                      Pinned
                    </StatusPill>
                  )}
                  <StatusPill color="sky" className="shrink-0 whitespace-nowrap">{ann.category}</StatusPill>
                  <h3 className="truncate text-xs font-bold text-gray-900 dark:text-gray-100 sm:text-sm">
                    {ann.title}
                  </h3>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={busyId !== null}
                    onClick={() => handleTogglePin(ann)}
                    title={ann.isPinned ? "Unpin" : "Pin"}
                    aria-label={ann.isPinned ? "Unpin announcement" : "Pin announcement"}
                    className={`h-7 w-7 hover:bg-gray-100 dark:hover:bg-zinc-800 ${
                      ann.isPinned ? "text-amber-600 dark:text-amber-400" : "text-gray-500 dark:text-gray-400"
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
                    disabled={busyId !== null}
                    onClick={() => handleDelete(ann.id, ann.title)}
                    title="Delete"
                    aria-label="Delete announcement"
                    className="h-7 w-7 text-gray-500 dark:text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <p dir="auto" className="mt-1.5 line-clamp-2 break-words text-xs text-gray-600 dark:text-gray-400">
                {ann.content}
              </p>

              <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-gray-500 dark:text-gray-400">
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
