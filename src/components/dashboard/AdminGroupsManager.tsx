// src/components/dashboard/AdminGroupsManager.tsx
"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  UserPlus,
  Trash2,
  X,
  GraduationCap,
  Edit2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { ChoiceInput } from "@/components/forms/choice-input";
import { SearchInput } from "@/components/forms/search-input";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";
import { apiErrorMessage } from "@/lib/api-error";

export interface SquadRecord {
  id: string;
  name: string;
  description?: string | null;
  memberCount: number;
}

// Structural subset of userService.getAllUsers() — the fields this manager and the
// accounts list both read.
export interface GroupManagerUserRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  squadId: string | null;
  cfHandle: string | null;
  squad: { id: string; name: string } | null;
}

interface AdminGroupsManagerProps {
  initialSquads: SquadRecord[];
  allUsers: GroupManagerUserRecord[];
}

interface Feedback {
  text: string;
  ok: boolean;
}

// The add-to-group panel scrolls, so an unfiltered 200-trainee roster would paint
// 200 rows on open. "Select all" still means every match, not just these.
const MAX_CANDIDATES = 60;

export function AdminGroupsManager({
  initialSquads,
  allUsers,
}: AdminGroupsManagerProps) {
  const router = useRouter();
  const [squads, setSquads] = useState<SquadRecord[]>(initialSquads);
  const [userList, setUserList] = useState<GroupManagerUserRecord[]>(allUsers);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [isSavingGroup, setIsSavingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Successes fade on their own; failures stay until dismissed so a validation
  // message isn't gone before it can be read.
  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    if (ok) feedbackTimer.current = setTimeout(() => setFeedback(null), 3000);
  };

  const [editingSquad, setEditingSquad] = useState<SquadRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingSquadId, setDeletingSquadId] = useState<string | null>(null);
  const [groupQuery, setGroupQuery] = useState("");

  const [targetSquad, setTargetSquad] = useState<SquadRecord | null>(null);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [traineeSearch, setTraineeSearch] = useState("");
  const [candidateScope, setCandidateScope] = useState<"all" | "unassigned">("all");
  const [isSubmittingTrainee, setIsSubmittingTrainee] = useState(false);
  const [isRemovingTrainee, setIsRemovingTrainee] = useState(false);

  const closeTraineePicker = () => {
    setTargetSquad(null);
    setSelectedUserIds([]);
    setTraineeSearch("");
    setCandidateScope("all");
  };

  const toggleTrainee = (userId: string) =>
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim() || isSavingGroup) return;

    setIsSavingGroup(true);
    try {
      const res = await fetch("/api/squads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newGroupName.trim(),
          description: newGroupDescription.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(
          apiErrorMessage(data, "Failed to create group.", { name: "Group name" }),
          false
        );
        return;
      }

      const created: SquadRecord = {
        id: data.squad.id,
        name: data.squad.name,
        description: data.squad.description,
        memberCount: 0,
      };

      setSquads((prev) => [created, ...prev]);
      setIsCreatingGroup(false);
      setNewGroupName("");
      setNewGroupDescription("");
      router.refresh();
      showFeedback(`Group "${created.name}" created.`);
    } catch {
      showFeedback("Network error creating group. Nothing was saved.", false);
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleOpenEdit = (squad: SquadRecord) => {
    setEditingSquad(squad);
    setEditName(squad.name);
    setEditDescription(squad.description || "");
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingSquad || !editName.trim() || isSavingEdit) return;

    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/squads/${editingSquad.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(
          apiErrorMessage(data, "Failed to update group.", { name: "Group name" }),
          false
        );
        return;
      }

      const updatedName = editName.trim();
      const updatedDesc = editDescription.trim() || null;

      setSquads((prev) =>
        prev.map((s) =>
          s.id === editingSquad.id ? { ...s, name: updatedName, description: updatedDesc } : s
        )
      );

      setUserList((prev) =>
        prev.map((u) =>
          u.squadId === editingSquad.id
            ? { ...u, squad: { id: editingSquad.id, name: updatedName } }
            : u
        )
      );

      router.refresh();
      setEditingSquad(null);
      showFeedback(`Group "${updatedName}" updated.`);
    } catch {
      showFeedback("Network error updating group. Nothing was saved.", false);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteGroup = async (squad: SquadRecord) => {
    if (
      !confirm(
        `Remove the group "${squad.name}"? Enrolled trainees stay in the community as unassigned.`
      )
    ) {
      return;
    }

    setDeletingSquadId(squad.id);
    try {
      const res = await fetch(`/api/squads/${squad.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showFeedback(apiErrorMessage(data, "Failed to delete group."), false);
        return;
      }

      setSquads((prev) => prev.filter((s) => s.id !== squad.id));
      setUserList((prev) =>
        prev.map((u) =>
          u.squadId === squad.id ? { ...u, squadId: null, squad: null } : u
        )
      );

      router.refresh();
      showFeedback(`Group "${squad.name}" removed.`);
    } catch {
      showFeedback("Network error deleting group. The group is still there.", false);
    } finally {
      setDeletingSquadId(null);
    }
  };

  const handleAssignTrainees = async () => {
    if (!targetSquad || selectedUserIds.length === 0 || isSubmittingTrainee) return;
    setIsSubmittingTrainee(true);

    const ids = selectedUserIds;
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, squadId: targetSquad.id }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showFeedback(apiErrorMessage(data, "Could not add the trainees."), false);
        return;
      }

      const added = typeof data.count === "number" ? data.count : ids.length;

      setUserList((prev) =>
        prev.map((u) =>
          ids.includes(u.id)
            ? { ...u, squadId: targetSquad.id, squad: { id: targetSquad.id, name: targetSquad.name } }
            : u
        )
      );

      setSquads((prev) =>
        prev.map((s) =>
          s.id === targetSquad.id ? { ...s, memberCount: s.memberCount + added } : s
        )
      );

      router.refresh();
      closeTraineePicker();
      showFeedback(
        `Added ${added} ${added === 1 ? "trainee" : "trainees"} to "${targetSquad.name}".`
      );
    } catch {
      showFeedback("Network error adding trainees.", false);
    } finally {
      setIsSubmittingTrainee(false);
    }
  };

  const handleRemoveTrainee = async (userId: string, userName: string, squadId: string) => {
    if (!confirm(`Remove ${userName} from this group?`) || isRemovingTrainee) return;

    setIsRemovingTrainee(true);
    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId: null,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showFeedback(
          apiErrorMessage(data, `Could not remove ${userName}.`),
          false
        );
        return;
      }

      setUserList((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, squadId: null, squad: null } : u))
      );
      setSquads((prev) =>
        prev.map((s) => (s.id === squadId ? { ...s, memberCount: Math.max(0, s.memberCount - 1) } : s))
      );
      router.refresh();
      showFeedback(`Removed ${userName} from group.`);
    } catch {
      showFeedback(`Network error removing ${userName}. They are still in the group.`, false);
    } finally {
      setIsRemovingTrainee(false);
    }
  };

  // Typing re-filters the whole roster, so the result is memoized instead of
  // rebuilt on every keystroke-driven render. Every account is a candidate,
  // including staff: putting one in a group is what makes him a trainee as well.
  const matchingCandidates = useMemo(() => {
    const q = traineeSearch.trim().toLowerCase();
    return userList.filter((u) => {
      if (targetSquad && u.squadId === targetSquad.id) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.cfHandle && u.cfHandle.toLowerCase().includes(q))
      );
    });
  }, [userList, traineeSearch, targetSquad]);

  // The search box answers "who is this?", the scope toggle answers "who still
  // needs a group?" — an admin marking a full session only wants the latter.
  const unassignedCandidates = useMemo(
    () => matchingCandidates.filter((u) => !u.squadId),
    [matchingCandidates]
  );

  const candidateTrainees =
    candidateScope === "unassigned" ? unassignedCandidates : matchingCandidates;

  const visibleCandidates = candidateTrainees.slice(0, MAX_CANDIDATES);

  const allCandidatesSelected =
    candidateTrainees.length > 0 &&
    candidateTrainees.every((trainee) => selectedUserIds.includes(trainee.id));

  const filteredSquads = useMemo(() => {
    const q = groupQuery.trim().toLowerCase();
    if (!q) return squads;
    return squads.filter((squad) => {
      if (
        squad.name.toLowerCase().includes(q) ||
        (squad.description && squad.description.toLowerCase().includes(q))
      ) {
        return true;
      }
      return userList.some(
        (u) =>
          (u.squadId === squad.id || u.squad?.id === squad.id) &&
          (u.name.toLowerCase().includes(q) ||
            (u.cfHandle && u.cfHandle.toLowerCase().includes(q)))
      );
    });
  }, [squads, userList, groupQuery]);

  return (
    <div className="space-y-4 font-sans">
      <SectionHeader
        icon={Users}
        title={`Training Groups (${squads.length})`}
        actions={
          !isCreatingGroup && (
            <Button
              variant="primaryBlue"
              size="sm"
              onClick={() => setIsCreatingGroup(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Group</span>
            </Button>
          )
        }
      />

      {feedback && (
        <AlertBanner variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </AlertBanner>
      )}

      {isCreatingGroup && (
        <EditorPanel
          title="Create New Training Group"
          accent="sky"
          onClose={() => setIsCreatingGroup(false)}
        >
          <Form onSubmit={handleCreateGroup} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Group Name">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Level 1 (Intermediate), Dynamic Programming Squad"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="font-medium"
                />
              </FormField>

              <FormField label="Curriculum Focus / Description">
                <Input
                  type="text"
                  placeholder="e.g. Fundamentals of C++, basic loops and math"
                  value={newGroupDescription}
                  onChange={(e) => setNewGroupDescription(e.target.value)}
                />
              </FormField>
            </div>

            <EditorActions
              onCancel={() => setIsCreatingGroup(false)}
              submitLabel="Save Group"
              busy={isSavingGroup}
              className="border-t border-gray-100 pt-2 dark:border-zinc-800"
            />
          </Form>
        </EditorPanel>
      )}

      {editingSquad && (
        <EditorPanel
          title={`Edit Group: ${editingSquad.name}`}
          accent="amber"
          onClose={() => setEditingSquad(null)}
        >
          <Form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Group Name">
                <Input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="font-bold"
                />
              </FormField>

              <FormField label="Curriculum Focus / Description">
                <Input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </FormField>
            </div>

            <EditorActions
              onCancel={() => setEditingSquad(null)}
              submitLabel="Save Changes"
              busy={isSavingEdit}
              className="border-t border-gray-100 pt-2 dark:border-zinc-800"
            />
          </Form>
        </EditorPanel>
      )}

      {targetSquad && (
        <EditorPanel
          title={`Add trainees to "${targetSquad.name}"`}
          accent="sky"
          onClose={closeTraineePicker}
        >
          <SearchInput
            value={traineeSearch}
            onChange={setTraineeSearch}
            placeholder="Search trainee by name, email, or handle..."
          />

          <SegmentedToggle<"all" | "unassigned">
            ariaLabel="Which trainees to list"
            value={candidateScope}
            onChange={setCandidateScope}
            options={[
              { value: "all", label: `All (${matchingCandidates.length})` },
              {
                value: "unassigned",
                label: `Unassigned only (${unassignedCandidates.length})`,
              },
            ]}
          />

          <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
            <span>
              Tick everyone who attends this group, then add them in one go.
            </span>
            {candidateTrainees.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 shrink-0 px-1.5 text-[11px] font-bold"
                onClick={() =>
                  setSelectedUserIds(
                    allCandidatesSelected ? [] : candidateTrainees.map((t) => t.id)
                  )
                }
              >
                {allCandidatesSelected ? "Clear" : `Select all matches (${candidateTrainees.length})`}
              </Button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 rounded-md border dark:divide-zinc-800">
            {candidateTrainees.length === 0 ? (
              <EmptyState
                title={
                  candidateScope === "unassigned"
                    ? "No unassigned trainee matches your search — everyone else already has a group."
                    : "No eligible trainees found matching your search."
                }
              />
            ) : (
              <>
                {visibleCandidates.map((trainee) => {
                const isSelected = selectedUserIds.includes(trainee.id);

                return (
                  <label
                    key={trainee.id}
                    className={`flex cursor-pointer items-center justify-between p-2.5 text-xs transition-colors ${
                      isSelected
                        ? "bg-sky-50 ring-1 ring-inset ring-sky-300 dark:bg-sky-950/40 dark:ring-sky-800"
                        : "hover:bg-gray-50 dark:hover:bg-zinc-800/50"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-gray-900 dark:text-gray-100">
                        {trainee.name}
                      </div>
                      <div className="text-[11px] font-mono text-gray-500">
                        {trainee.email} {trainee.cfHandle ? `• @${trainee.cfHandle}` : ""}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {trainee.squad?.name ? (
                        <StatusPill color="neutral" tone="translucent">
                          {trainee.squad.name}
                        </StatusPill>
                      ) : (
                        <StatusPill color="amber" tone="translucent">
                          Unassigned
                        </StatusPill>
                      )}
                      <ChoiceInput
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleTrainee(trainee.id)}
                        controlClassName="cursor-pointer text-sky-600"
                      />
                    </div>
                  </label>
                  );
                })}
                {candidateTrainees.length > visibleCandidates.length && (
                  <p className="p-2.5 text-[11px] text-gray-500 dark:text-zinc-500">
                    {candidateTrainees.length - visibleCandidates.length} more not shown — keep
                    typing to narrow the list, or use Select all matches to add them in one go.
                  </p>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-2 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeTraineePicker}
              className="border-gray-300 text-gray-600 dark:border-zinc-700 dark:text-gray-300"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primaryBlue"
              size="sm"
              disabled={selectedUserIds.length === 0 || isSubmittingTrainee}
              onClick={handleAssignTrainees}
            >
              {isSubmittingTrainee
                ? "Adding..."
                : selectedUserIds.length > 0
                  ? `Add ${selectedUserIds.length} to group`
                  : "Add to group"}
            </Button>
          </div>
        </EditorPanel>
      )}

      {squads.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No training groups yet"
          hint="Create a group, then add the trainees who attend it."
          className="rounded-xl border border-dashed border-gray-300 dark:border-zinc-700"
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SearchInput
              value={groupQuery}
              onChange={setGroupQuery}
              placeholder="Filter groups or trainees..."
              className="w-full sm:w-72"
            />
            {groupQuery.trim() && (
              <span className="font-mono text-[11px] text-gray-500 dark:text-zinc-400">
                Showing {filteredSquads.length} of {squads.length} groups
              </span>
            )}
          </div>

          {filteredSquads.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No matching groups"
              hint="Try a different group name, trainee name, or Codeforces handle."
              className="rounded-xl border border-dashed border-gray-300 dark:border-zinc-700"
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredSquads.map((squad) => {
                const squadMembers = userList.filter(
                  (u) => u.squadId === squad.id || u.squad?.id === squad.id
                );

                return (
                  <div
                    key={squad.id}
                    className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 sm:p-5"
                  >
              <div className="flex items-center justify-between gap-2 border-b border-gray-100 pb-2.5 dark:border-zinc-800">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-gray-900 dark:text-gray-100">
                    {squad.name}
                  </h3>
                  <p className="truncate text-[11px] text-gray-500 dark:text-gray-400">
                    {squadMembers.length} {squadMembers.length === 1 ? "trainee" : "trainees"}
                    {squad.description ? ` • ${squad.description}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="primaryBlue"
                    size="sm"
                    onClick={() => {
                      setTargetSquad(squad);
                      setSelectedUserIds([]);
                    }}
                    title="Add trainees to this group"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-500 hover:text-amber-600 dark:text-gray-400"
                    onClick={() => handleOpenEdit(squad)}
                    title="Edit group name and description"
                    aria-label={`Edit ${squad.name}`}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-500 hover:text-red-600 dark:text-gray-400"
                    disabled={deletingSquadId === squad.id}
                    onClick={() => handleDeleteGroup(squad)}
                    title="Remove group"
                    aria-label={`Remove ${squad.name}`}
                  >
                    {deletingSquadId === squad.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                {squadMembers.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-gray-200 py-2 text-center text-xs text-gray-500 dark:text-gray-400 dark:border-zinc-800">
                    No trainees in this group yet.
                  </p>
                ) : (
                  <div className="max-h-48 divide-y divide-gray-100 overflow-y-auto dark:divide-zinc-800/60">
                    {squadMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between py-1.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2 truncate">
                          <GraduationCap className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          <span className="truncate font-bold text-gray-900 dark:text-gray-100">
                            {member.name}
                          </span>
                          <span className="truncate font-mono text-[10px] text-gray-500 dark:text-gray-400">
                            {member.cfHandle
                              ? `@${member.cfHandle}`
                              : member.email && !member.email.endsWith(".invalid")
                                ? member.email
                                : "No CF handle"}
                          </span>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-gray-500 dark:text-gray-400 hover:text-red-600"
                          disabled={isRemovingTrainee}
                          onClick={() => handleRemoveTrainee(member.id, member.name, squad.id)}
                          title="Remove from group"
                          aria-label={`Remove ${member.name} from ${squad.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
