// src/components/dashboard/CreateSheetForm.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { SectionHeader } from "@/components/layout/section-header";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { AUTHORABLE_LEVELS, levelBadgeLabel } from "@/lib/squad-level";

interface TaskDraft {
  title: string;
  problemUrl: string;
  platform: "CODEFORCES" | "VJUDGE" | "INTERNAL";
  rating?: string;
}

const emptyTask: TaskDraft = { title: "", problemUrl: "", platform: "CODEFORCES", rating: "" };

/**
 * Shared sheet-creation form for both scopes:
 * - visibility="GLOBAL" -> requires `level`, posts without squadId (Admin only, enforced server-side)
 * - visibility="SQUAD"  -> requires `squadId`, posts without level (Admin only, enforced server-side)
 */
export function CreateSheetForm({
  visibility,
  squadId,
  squadOptions,
  triggerLabel = "New Sheet",
}: {
  visibility: "GLOBAL" | "SQUAD";
  /** Use when the target group is fixed — sent directly, no picker shown. */
  squadId?: string;
  /** Use when several groups are possible — renders a picker, first option preselected. */
  squadOptions?: { id: string; name: string }[];
  triggerLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState("0");
  const [selectedSquadId, setSelectedSquadId] = useState(squadId ?? squadOptions?.[0]?.id ?? "");
  const [tasks, setTasks] = useState<TaskDraft[]>([{ ...emptyTask }]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function updateTask(index: number, patch: Partial<TaskDraft>) {
    setTasks((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanTasks = tasks.filter((t) => t.title && t.problemUrl);
    if (cleanTasks.length === 0) {
      setError("Add at least one task with a title and problem URL.");
      return;
    }
    if (visibility === "SQUAD" && !selectedSquadId) {
      setError("Please select a squad.");
      return;
    }

    setLoading(true);
    const res = await fetch("/api/sheets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        description: description || undefined,
        visibility,
        level: visibility === "GLOBAL" ? Number(level) : undefined,
        squadId: visibility === "SQUAD" ? selectedSquadId : undefined,
        tasks: cleanTasks.map((t) => ({
          title: t.title,
          problemUrl: t.problemUrl,
          platform: t.platform,
          rating: t.rating ? Number(t.rating) : undefined,
        })),
      }),
    });
    setLoading(false);

    if (!res.ok) {
      const data = await res.json();
      setError(data.error?.formErrors?.[0] ?? data.error ?? "Failed to create sheet.");
      return;
    }

    setOpen(false);
    setTitle("");
    setDescription("");
    setTasks([{ ...emptyTask }]);
    router.refresh();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" /> {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{visibility === "GLOBAL" ? "Create Global Roadmap Sheet" : "Create Group Sheet"}</DialogTitle>
        </DialogHeader>
        <Form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Title" htmlFor="sheet-title">
            <Input id="sheet-title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Graph Theory Bootcamp" />
          </FormField>
          <FormField label="Description (optional)" htmlFor="sheet-desc">
            <Input id="sheet-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormField>

          {visibility === "SQUAD" && squadOptions && squadOptions.length > 1 && (
            <FormField label="Group">
              <Select value={selectedSquadId} onValueChange={setSelectedSquadId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a group" />
                </SelectTrigger>
                <SelectContent>
                  {squadOptions.map((squad) => (
                    <SelectItem key={squad.id} value={squad.id}>
                      {squad.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          )}

          {visibility === "GLOBAL" && (
            <FormField label="Training Level">
              <Select value={level} onValueChange={setLevel}>
                <SelectTrigger className="w-40">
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
          )}

          <div className="space-y-2">
            <SectionHeader
              title="Tasks"
              actions={
                <Button type="button" size="sm" variant="outline" onClick={() => setTasks((prev) => [...prev, { ...emptyTask }])}>
                  <Plus className="mr-1 h-3 w-3" /> Add Task
                </Button>
              }
            />
            {tasks.map((task, index) => (
              <div key={index} className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-md border p-2">
                <Input
                  placeholder="Task title"
                  value={task.title}
                  onChange={(e) => updateTask(index, { title: e.target.value })}
                  className="col-span-2"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setTasks((prev) => prev.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
                <Input
                  placeholder="https://codeforces.com/problemset/problem/..."
                  value={task.problemUrl}
                  onChange={(e) => {
                    const url = e.target.value;
                    let platform: "CODEFORCES" | "VJUDGE" | "INTERNAL" = "CODEFORCES";
                    if (url.includes("vjudge.net")) {
                      platform = "VJUDGE";
                    } else if (url && !url.includes("codeforces.com")) {
                      platform = "INTERNAL";
                    }
                    updateTask(index, { problemUrl: url, platform });
                  }}
                  className="col-span-2"
                />
                <Input
                  placeholder="Rating"
                  type="number"
                  value={task.rating}
                  onChange={(e) => updateTask(index, { rating: e.target.value })}
                />
              </div>
            ))}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "Creating..." : "Create Sheet"}
            </Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
