// src/components/dashboard/AdminGroupsManager.tsx
"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Users,
  Plus,
  UserPlus,
  Trash2,
  X,
  Edit2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { ChoiceInput } from "@/components/forms/choice-input";
import { SearchInput } from "@/components/forms/search-input";
import { SegmentedToggle } from "@/components/forms/segmented-toggle";
import { confirmAction } from "@/components/feedback/confirm-dialog";
import { Toast } from "@/components/feedback/toast";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { RowAction, SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";
import { apiErrorMessage } from "@/lib/api-error";
import { deriveSquadLevel, levelBadgeLabel } from "@/lib/squad-level";

/** The level is read from the group's name, and it decides which sheets the members see. */
function levelHint(name: string): string {
  const level = deriveSquadLevel(name);
  return level === null
    ? "Write Level 1 or Level 2 in the name. Without it the members see no sheets."
    : `The members see the sheets and materials of ${levelBadgeLabel(level)}.`;
}

export interface SquadRecord {
  id: string;
  name: string;
  description?: string | null;
}

// Structural subset of userService.getAllUsers() — the fields this manager and the
// accounts list both read.
export interface GroupManagerUserRecord {
  id: string;
  username: string;
  name: string;
  /** Empty for staff who may not see contact details. */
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
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const [isSavingGroup, setIsSavingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const showFeedback = (text: string, ok = true) => {
    setFeedback({ text, ok });
  };

  const [editingSquad, setEditingSquad] = useState<SquadRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingSquadId, setDeletingSquadId] = useState<string | null>(null);
  const [groupQuery, setGroupQuery] = useState("");
  const [showWaiting, setShowWaiting] = useState(false);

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
    const confirmed = await confirmAction({
      title: `Delete ${squad.name}?`,
      body: "Its trainees stay in the community, without a group.",
      action: "Delete group",
    });
    if (!confirmed) return;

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

  const handleRemoveTrainee = async (userId: string, userName: string) => {
    if (isRemovingTrainee) return;
    const confirmed = await confirmAction({
      title: `Remove ${userName} from this group?`,
      body: "Their account, XP and progress stay as they are.",
      action: "Remove",
    });
    if (!confirmed) return;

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
        u.username.toLowerCase().includes(q) ||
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

  /** Only the names on the list now: picks made under another search stay as they are. */
  const pickListed = (picked: boolean) => {
    const listed = new Set(candidateTrainees.map((trainee) => trainee.id));
    setSelectedUserIds((prev) => {
      const others = prev.filter((id) => !listed.has(id));
      return picked ? [...others, ...listed] : others;
    });
  };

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

  const searchedName = groupQuery.trim().toLowerCase();

  // Trainees nobody has put in a group: they see no sheets until somebody does.
  const waiting = userList
    .filter((u) => u.role === "TRAINEE" && !u.squadId)
    .sort((a, b) => a.name.localeCompare(b.name));
  const waitingFound = searchedName
    ? waiting.filter((u) => [u.name, u.username, u.cfHandle ?? ""].some((text) => text.toLowerCase().includes(searchedName)))
    : [];
  const waitingListed = showWaiting && !searchedName ? waiting : waitingFound;

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Users}
        title="Groups"
        subtitle="Who trains together."
        actions={
          !isCreatingGroup && (
            <Button
              variant="primaryBlue"
              size="sm"
              onClick={() => setIsCreatingGroup(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New group</span>
            </Button>
          )
        }
      />

      {feedback && (
        <Toast variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      {isCreatingGroup && (
        <EditorPanel
          title="New group"
          onClose={() => setIsCreatingGroup(false)}
        >
          <Form onSubmit={handleCreateGroup} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Name" hint={levelHint(newGroupName)}>
                <Input
                  type="text"
                  required
                  placeholder="e.g. Level 1 - Saturday"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="font-medium"
                />
              </FormField>

              <FormField label="Description">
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
              submitLabel="Create group"
              busy={isSavingGroup}
            />
          </Form>
        </EditorPanel>
      )}

      {editingSquad && (
        <EditorPanel
          key={editingSquad.id}
          title={`Edit ${editingSquad.name}`}
          onClose={() => setEditingSquad(null)}
        >
          <Form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Name" hint={levelHint(editName)}>
                <Input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="font-bold"
                />
              </FormField>

              <FormField label="Description">
                <Input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
              </FormField>
            </div>

            <EditorActions
              onCancel={() => setEditingSquad(null)}
              submitLabel="Save changes"
              busy={isSavingEdit}
            />
          </Form>
        </EditorPanel>
      )}

      {targetSquad && (
        <EditorPanel
          key={targetSquad.id}
          title={`Add trainees to ${targetSquad.name}`}
          onClose={closeTraineePicker}
        >
          <SearchInput
            value={traineeSearch}
            onChange={setTraineeSearch}
            placeholder="Search by name, email or handle"
          />

          <SegmentedToggle<"all" | "unassigned">
            ariaLabel="Which trainees to list"
            value={candidateScope}
            onChange={setCandidateScope}
            options={[
              { value: "all", label: `All (${matchingCandidates.length})` },
              {
                value: "unassigned",
                label: `No group (${unassignedCandidates.length})`,
              },
            ]}
          />

          <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-gray-400">
            <span>{selectedUserIds.length} selected</span>
            {candidateTrainees.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 shrink-0 px-1.5 text-[11px] font-bold"
                onClick={() => pickListed(!allCandidatesSelected)}
              >
                {allCandidatesSelected ? "Clear" : `Select all (${candidateTrainees.length})`}
              </Button>
            )}
          </div>

          <div className="max-h-72 divide-y divide-gray-200 overflow-y-auto dark:divide-zinc-800">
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
                        ? "bg-sky-500/10"
                        : "hover:bg-gray-500/10"
                    }`}
                  >
                    <div>
                      <div className="font-bold text-gray-900 dark:text-gray-100">
                        {trainee.name}
                      </div>
                      <div className="text-[11px] font-mono text-gray-500 dark:text-zinc-400">
                        {trainee.email || trainee.username} {trainee.cfHandle ? `• @${trainee.cfHandle}` : ""}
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
                  <p className="p-2.5 text-[11px] text-gray-500 dark:text-zinc-400">
                    {candidateTrainees.length - visibleCandidates.length} more not shown — keep
                    typing to narrow the list, or use Select all.
                  </p>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeTraineePicker}
              className="border-gray-300 text-gray-600 dark:border-zinc-700 dark:text-gray-300 dark:hover:text-accent-foreground"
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
          title="No groups yet"
          hint="Create a group, then add the trainees who attend it."
        />
      ) : (
        <>
          <SearchInput
            value={groupQuery}
            onChange={setGroupQuery}
            placeholder="Search groups or trainees"
            className="w-full sm:w-72"
          />

          {filteredSquads.length === 0 && waitingFound.length === 0 ? (
            <EmptyState icon={Users} title="No group or trainee matches that search" />
          ) : (
            <SettingsList>
              {waiting.length > 0 && (!searchedName || waitingFound.length > 0) && (
                <SettingsRow
                  title="Waiting for a group"
                  badges={<StatusPill color="amber">{waiting.length}</StatusPill>}
                  meta="They see no sheets yet. Use the add button of a group below."
                  actions={
                    !searchedName && (
                      <RowAction
                        icon={showWaiting ? ChevronUp : ChevronDown}
                        label={showWaiting ? "Hide who is waiting" : "Show who is waiting"}
                        expanded={showWaiting}
                        onClick={() => setShowWaiting((open) => !open)}
                      />
                    )
                  }
                >
                  {waitingListed.length > 0 && (
                    <ul className="mt-3 grid gap-x-6 gap-y-1.5 rounded-2xl bg-gray-500/[0.06] p-3 text-xs dark:bg-white/[0.04] sm:grid-cols-2">
                      {waitingListed.map((u) => (
                        <li key={u.id} className="truncate">
                          <span className="font-bold text-gray-900 dark:text-gray-100">{u.name}</span>
                          <span className="ml-1.5 font-mono text-[11px] text-gray-500 dark:text-gray-400">
                            {u.cfHandle ? `@${u.cfHandle}` : u.username}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </SettingsRow>
              )}
              {filteredSquads.map((squad) => {
                const members = userList
                  .filter((u) => u.squadId === squad.id || u.squad?.id === squad.id)
                  .sort((a, b) => a.name.localeCompare(b.name));
                // A search for a person has to show that person, not just the group.
                const found = searchedName
                  ? members.filter(
                      (u) =>
                        u.name.toLowerCase().includes(searchedName) ||
                        u.cfHandle?.toLowerCase().includes(searchedName)
                    )
                  : [];
                const isOpen = openGroupId === squad.id;
                const listed = isOpen ? members : found;

                return (
                  <SettingsRow
                    key={squad.id}
                    title={squad.name}
                    badges={
                      deriveSquadLevel(squad.name) === null && <StatusPill color="amber">No level: no sheets</StatusPill>
                    }
                    meta={
                      <>
                        <span>
                          {members.length} {members.length === 1 ? "trainee" : "trainees"}
                        </span>
                        {squad.description && <span>· {squad.description}</span>}
                      </>
                    }
                    actions={
                      <>
                        <RowAction
                          icon={UserPlus}
                          label={`Add trainees to ${squad.name}`}
                          onClick={() => {
                            setTargetSquad(squad);
                            setSelectedUserIds([]);
                            setCandidateScope(waiting.length > 0 ? "unassigned" : "all");
                          }}
                        />
                        <RowAction
                          icon={Edit2}
                          label={`Edit ${squad.name}`}
                          onClick={() => handleOpenEdit(squad)}
                        />
                        <RowAction
                          icon={Trash2}
                          label={`Remove ${squad.name}`}
                          tone="danger"
                          busy={deletingSquadId === squad.id}
                          onClick={() => handleDeleteGroup(squad)}
                        />
                        <RowAction
                          icon={isOpen ? ChevronUp : ChevronDown}
                          label={isOpen ? `Hide ${squad.name} trainees` : `Show ${squad.name} trainees`}
                          expanded={isOpen}
                          onClick={() => setOpenGroupId(isOpen ? null : squad.id)}
                        />
                      </>
                    }
                  >
                    {isOpen && members.length === 0 && (
                      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">No trainees yet.</p>
                    )}
                    {listed.length > 0 && (
                      <ul className="mt-3 grid gap-x-6 gap-y-0.5 rounded-2xl bg-gray-500/[0.06] p-3 dark:bg-white/[0.04] sm:grid-cols-2">
                        {listed.map((member) => (
                          <li key={member.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="min-w-0 truncate">
                              <span className="font-bold text-gray-900 dark:text-gray-100">{member.name}</span>
                              {member.cfHandle && (
                                <span className="ml-1.5 font-mono text-[11px] text-gray-500 dark:text-gray-400">
                                  @{member.cfHandle}
                                </span>
                              )}
                            </span>
                            <RowAction
                              icon={X}
                              label={`Remove ${member.name} from ${squad.name}`}
                              tone="danger"
                              disabled={isRemovingTrainee}
                              onClick={() => handleRemoveTrainee(member.id, member.name)}
                              className="h-7 w-7"
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </SettingsRow>
                );
              })}
            </SettingsList>
          )}
        </>
      )}
    </SettingsPanel>
  );
}
