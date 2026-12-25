// src/components/dashboard/AdminAttentionManager.tsx
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BellRing, Edit2, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { ChoiceInput } from "@/components/forms/choice-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { formatServerTime } from "@/lib/server-time";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";
import { apiErrorMessage } from "@/lib/api-error";

export interface AttentionRecord {
  id: string;
  label: string;
  title: string;
  url: string | null;
  startsAt: string;
  note: string | null;
  isActive: boolean;
}

const DEFAULT_LABEL = "Before contest";

const FIELD_LABELS: Record<string, string> = {
  label: "Label",
  title: "Title",
  startsAt: "Start time",
  url: "Link",
  note: "Note",
};

/** The datetime-local shape, in the editor's own clock. */
function toInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminAttentionManager() {
  const [items, setItems] = useState<AttentionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  const [label, setLabel] = useState(DEFAULT_LABEL);
  const [title, setTitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    try {
      const response = await fetch("/api/attention?all=1");
      const data = await response.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      setFeedback({ text: "Could not read the list. Check your connection.", ok: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const closeEditor = () => {
    setIsCreating(false);
    setEditingId(null);
  };

  const handleStartCreate = () => {
    setEditingId(null);
    setLabel(DEFAULT_LABEL);
    setTitle("");
    setStartsAt("");
    setUrl("");
    setNote("");
    setIsActive(true);
    setIsCreating(true);
  };

  const handleStartEdit = (item: AttentionRecord) => {
    setEditingId(item.id);
    setLabel(item.label);
    setTitle(item.title);
    setStartsAt(toInputValue(item.startsAt));
    setUrl(item.url ?? "");
    setNote(item.note ?? "");
    setIsActive(item.isActive);
    setIsCreating(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startsAt || isSaving) return;

    setIsSaving(true);
    try {
      // Clearing a link or a note means null on the way in, so the old value is
      // actually dropped; on create there is nothing to drop, so it stays absent.
      const cleared = editingId ? null : undefined;
      const response = await fetch(editingId ? `/api/attention/${editingId}` : "/api/attention", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: label.trim() || DEFAULT_LABEL,
          title: title.trim(),
          // Sent as UTC: the editor typed a local clock, and the server must not
          // have to guess which one it was.
          startsAt: new Date(startsAt).toISOString(),
          url: url.trim() || cleared,
          note: note.trim() || cleared,
          isActive,
        }),
      });

      if (!response.ok) {
        setFeedback({
          text: apiErrorMessage(
            await response.json().catch(() => ({})),
            "The item was not saved.",
            FIELD_LABELS
          ),
          ok: false,
        });
        return;
      }

      await refetch();
      closeEditor();
      setFeedback({ text: editingId ? "Item updated." : "Item added to the sidebar.", ok: true });
    } catch {
      setFeedback({ text: "Network error. The item was not saved.", ok: false });
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (item: AttentionRecord) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/attention/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      if (!response.ok) {
        setFeedback({
          text: apiErrorMessage(
            await response.json().catch(() => ({})),
            "The item was not changed.",
            FIELD_LABELS
          ),
          ok: false,
        });
        return;
      }
      await refetch();
    } catch {
      setFeedback({ text: "Network error. The item was not changed.", ok: false });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: AttentionRecord) => {
    if (!confirm(`Remove "${item.title}" from the sidebar?`) || busyId) return;
    setBusyId(item.id);
    try {
      const response = await fetch(`/api/attention/${item.id}`, { method: "DELETE" });
      if (!response.ok) {
        setFeedback({
          text: apiErrorMessage(
            await response.json().catch(() => ({})),
            "Deletion failed. The database was not changed.",
            FIELD_LABELS
          ),
          ok: false,
        });
        return;
      }
      if (editingId === item.id) closeEditor();
      await refetch();
      setFeedback({ text: "Item removed.", ok: true });
    } catch {
      setFeedback({ text: "Network error. The item was not deleted.", ok: false });
    } finally {
      setBusyId(null);
    }
  };

  const now = Date.now();

  return (
    <div className="space-y-3 font-sans">
      <SectionHeader
        icon={BellRing}
        title={`Pay attention (${items.length})`}
        actions={
          !isCreating && (
            <Button variant="primaryBlue" size="sm" onClick={handleStartCreate}>
              <Plus className="h-3.5 w-3.5" />
              New Item
            </Button>
          )
        }
      />

      {feedback && (
        <AlertBanner variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </AlertBanner>
      )}

      {isCreating && (
        <EditorPanel
          title={editingId ? "Edit Item" : "New Sidebar Item"}
          onClose={() => setIsCreating(false)}
        >
          <Form onSubmit={handleSave} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Label" hint={`Sits above the title — "${DEFAULT_LABEL}", "Registration closes"…`}>
                <Input
                  type="text"
                  maxLength={40}
                  placeholder={DEFAULT_LABEL}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
              </FormField>

              <FormField label="Start time" hint="Your own clock; the community runs on the Cairo lab clock.">
                <Input
                  type="datetime-local"
                  required
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </FormField>
            </div>

            <FormField label="Title" hint="e.g. Codeforces Round 1129 (Div. 2)">
              <Input
                type="text"
                required
                maxLength={120}
                placeholder="Contest or deadline"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </FormField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Link" hint="Optional — where the Register now link leads.">
                <Input
                  type="url"
                  maxLength={500}
                  placeholder="https://codeforces.com/contest/1129"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </FormField>

              <FormField label="Note" hint="Optional — a small line under the link.">
                <Input
                  type="text"
                  maxLength={120}
                  placeholder="*has extra registration"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </FormField>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-2 dark:border-zinc-800">
              <label className="flex cursor-pointer items-center gap-1.5 font-medium text-gray-700 dark:text-gray-300">
                <ChoiceInput
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  controlClassName="rounded text-sky-600 cursor-pointer"
                />
                <span>Show in the sidebar</span>
              </label>

              <EditorActions
                onCancel={() => setIsCreating(false)}
                submitLabel={editingId ? "Save Changes" : "Add Item"}
                busy={isSaving}
              />
            </div>
          </Form>
        </EditorPanel>
      )}

      <div className="space-y-2">
        {loading ? (
          <EmptyState
            icon={BellRing}
            title="Loading the sidebar items"
            hint="Reading the community calendar…"
            className="rounded border border-dashed border-gray-300 dark:border-zinc-700"
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={BellRing}
            title="Nothing in the sidebar yet"
            hint="Add the next contest and everyone sees it counting down."
            className="rounded border border-dashed border-gray-300 dark:border-zinc-700"
          />
        ) : (
          items.map((item) => {
            const started = new Date(item.startsAt).getTime() <= now;
            return (
              <div
                key={item.id}
                className="rounded-lg border border-gray-200 bg-white p-3.5 transition-colors dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <StatusPill color="sky">{item.label}</StatusPill>
                    <h3 className="truncate text-xs font-bold text-gray-900 dark:text-gray-100 sm:text-sm">
                      {item.title}
                    </h3>
                    {started && <StatusPill color="neutral">Started</StatusPill>}
                    {!item.isActive && <StatusPill color="amber">Hidden</StatusPill>}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busyId !== null}
                      onClick={() => handleToggleActive(item)}
                      title={item.isActive ? "Hide from the sidebar" : "Show in the sidebar"}
                      aria-label={item.isActive ? "Hide item" : "Show item"}
                      className="h-7 w-7 text-gray-500 hover:bg-gray-100 hover:text-sky-600 dark:hover:bg-zinc-800 dark:hover:text-sky-400"
                    >
                      {item.isActive ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleStartEdit(item)}
                      title="Edit"
                      aria-label="Edit item"
                      className="h-7 w-7 text-gray-500 hover:bg-gray-100 hover:text-sky-600 dark:hover:bg-zinc-800 dark:hover:text-sky-400"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={busyId !== null}
                      onClick={() => handleDelete(item)}
                      title="Delete"
                      aria-label="Delete item"
                      className="h-7 w-7 text-gray-500 dark:text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <p className="mt-1.5 font-mono text-[11px] text-gray-600 dark:text-gray-400">
                  {formatServerTime(new Date(item.startsAt), { includeDate: true })}
                  {item.url ? (
                    <>
                      {" · "}
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cf-nav-tab font-sans font-semibold text-sky-700 hover:underline dark:text-sky-400"
                      >
                        Register now »
                      </a>
                    </>
                  ) : null}
                </p>
                {item.note && (
                  <p className="mt-0.5 text-[10px] text-gray-500 dark:text-zinc-500">{item.note}</p>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
