// src/components/dashboard/AdminGroupsManager.tsx
"use client";

import React, { useState } from "react";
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
import { TraineeMasterRecord } from "@/lib/master-plan-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/forms/form-field";
import { Form } from "@/components/forms/form";
import { ChoiceInput } from "@/components/forms/choice-input";
import { SearchInput } from "@/components/forms/search-input";
import { AlertBanner } from "@/components/feedback/alert-banner";
import { EmptyState } from "@/components/feedback/empty-state";
import { StatusPill } from "@/components/data-display/status-pill";
import { SectionHeader } from "@/components/layout/section-header";
import { EditorPanel, EditorActions } from "@/components/layout/editor-panel";

export interface SquadRecord {
  id: string;
  name: string;
  description?: string | null;
  memberCount: number;
}

interface AdminGroupsManagerProps {
  initialSquads: SquadRecord[];
  allUsers: any[];
  trainees: TraineeMasterRecord[];
}

export function AdminGroupsManager({
  initialSquads,
  allUsers,
  trainees,
}: AdminGroupsManagerProps) {
  const router = useRouter();
  const [squads, setSquads] = useState<SquadRecord[]>(initialSquads);
  const [userList, setUserList] = useState<any[]>(allUsers);
  const [isCreatingGroup, setIsCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  // Edit Group state
  const [editingSquad, setEditingSquad] = useState<SquadRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingSquadId, setDeletingSquadId] = useState<string | null>(null);

  // "Add Trainee to Group" Modal state
  const [targetSquad, setTargetSquad] = useState<SquadRecord | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [traineeSearch, setTraineeSearch] = useState("");
  const [isSubmittingTrainee, setIsSubmittingTrainee] = useState(false);

  // Create new group
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    try {
      const res = await fetch("/api/squads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newGroupName.trim(),
          description: newGroupDescription.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error?.name?._errors?.[0] || data.error || "Failed to create group.");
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
      setFeedback(`Group "${created.name}" created.`);
      setTimeout(() => setFeedback(null), 3000);
    } catch {
      alert("Network error creating group.");
    }
  };

  // Open Edit Group modal
  const handleOpenEdit = (squad: SquadRecord) => {
    setEditingSquad(squad);
    setEditName(squad.name);
    setEditDescription(squad.description || "");
  };

  // Save Edited Group
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSquad || !editName.trim()) return;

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

      const data = await res.json();
      if (!res.ok) {
        alert(data.error?.name?._errors?.[0] || data.error || "Failed to update group.");
        setIsSavingEdit(false);
        return;
      }

      const updatedName = editName.trim();
      const updatedDesc = editDescription.trim() || null;

      setSquads((prev) =>
        prev.map((s) =>
          s.id === editingSquad.id ? { ...s, name: updatedName, description: updatedDesc } : s
        )
      );

      // Update squad name in trainee userList
      setUserList((prev) =>
        prev.map((u) =>
          u.squadId === editingSquad.id
            ? { ...u, squad: { ...(u.squad || {}), name: updatedName } }
            : u
        )
      );

      router.refresh();
      setFeedback(`Group "${updatedName}" updated and synced live!`);
      setEditingSquad(null);
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error updating group.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete Group
  const handleDeleteGroup = async (squad: SquadRecord) => {
    if (
      !confirm(
        `Are you sure you want to remove the group "${squad.name}"? Enrolled trainees will remain in the community as unassigned.`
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
        alert(data.error || "Failed to delete group.");
        setDeletingSquadId(null);
        return;
      }

      setSquads((prev) => prev.filter((s) => s.id !== squad.id));
      setUserList((prev) =>
        prev.map((u) =>
          u.squadId === squad.id ? { ...u, squadId: null, squad: null } : u
        )
      );

      router.refresh();
      setFeedback(`Group "${squad.name}" removed.`);
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error deleting group.");
    } finally {
      setDeletingSquadId(null);
    }
  };

  // Add trainee to squad
  const handleAssignTrainee = async () => {
    if (!targetSquad || !selectedUserId) return;
    setIsSubmittingTrainee(true);

    try {
      const res = await fetch(`/api/users/${selectedUserId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId: targetSquad.id,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to add trainee to group.");
        setIsSubmittingTrainee(false);
        return;
      }

      // Update local state
      setUserList((prev) =>
        prev.map((u) =>
          u.id === selectedUserId
            ? { ...u, squadId: targetSquad.id, squad: { id: targetSquad.id, name: targetSquad.name } }
            : u
        )
      );

      // Increment member count
      setSquads((prev) =>
        prev.map((s) => (s.id === targetSquad.id ? { ...s, memberCount: s.memberCount + 1 } : s))
      );

      const assignedUser = userList.find((u) => u.id === selectedUserId);
      router.refresh();
      setFeedback(
        `Added ${assignedUser?.name || "Trainee"} to "${targetSquad.name}" successfully!`
      );
      setTargetSquad(null);
      setSelectedUserId("");
      setTraineeSearch("");
      setTimeout(() => setFeedback(null), 3500);
    } catch {
      alert("Network error assigning trainee.");
    } finally {
      setIsSubmittingTrainee(false);
    }
  };

  // Remove trainee from squad
  const handleRemoveTrainee = async (userId: string, userName: string, squadId: string) => {
    if (!confirm(`Remove ${userName} from this group?`)) return;

    try {
      const res = await fetch(`/api/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          squadId: null,
        }),
      });

      if (res.ok) {
        setUserList((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, squadId: null, squad: null } : u))
        );
        setSquads((prev) =>
          prev.map((s) => (s.id === squadId ? { ...s, memberCount: Math.max(0, s.memberCount - 1) } : s))
        );
        router.refresh();
        setFeedback(`Removed ${userName} from group.`);
        setTimeout(() => setFeedback(null), 2500);
      }
    } catch {
      alert("Network error removing trainee.");
    }
  };

  // Filter candidates for Add Trainee modal
  const candidateTrainees = userList.filter((u) => {
    if (u.role !== "TRAINEE") return false;
    if (targetSquad && u.squadId === targetSquad.id) return false;
    if (!traineeSearch.trim()) return true;
    const q = traineeSearch.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.cfHandle && u.cfHandle.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4 font-sans">
      <SectionHeader
        icon={Users}
        title={`Training Groups & Cohorts (${squads.length})`}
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

      {feedback && <AlertBanner variant="success">{feedback}</AlertBanner>}

      {/* Create Group Form */}
      {isCreatingGroup && (
        <EditorPanel
          title="Create New Training Group"
          accent="blue"
          onClose={() => setIsCreatingGroup(false)}
        >
          <Form onSubmit={handleCreateGroup} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Group Name">
                <Input
                  type="text"
                  required
                  placeholder="e.g. Beginners (Level 0), Dynamic Programming Squad"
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
              className="border-t border-gray-100 pt-2 dark:border-zinc-800"
            />
          </Form>
        </EditorPanel>
      )}

      {/* Edit Group Form */}
      {editingSquad && (
        <EditorPanel
          title={`Edit Training Group: ${editingSquad.name}`}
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

            <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-2 dark:border-zinc-800">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingSquad(null)}
                className="border-gray-300 text-gray-600 dark:border-zinc-700 dark:text-gray-300"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSavingEdit}
                className="cursor-pointer bg-amber-500 font-bold text-slate-950 hover:bg-amber-600"
              >
                {isSavingEdit ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </Button>
            </div>
          </Form>
        </EditorPanel>
      )}

      {/* Modal: Add Trainee to Target Group */}
      {targetSquad && (
        <EditorPanel
          title={`Add Trainee to "${targetSquad.name}"`}
          accent="blue"
          onClose={() => setTargetSquad(null)}
        >
          <SearchInput
            value={traineeSearch}
            onChange={setTraineeSearch}
            placeholder="Search trainee by name, email, or handle..."
          />

          <div className="max-h-56 overflow-y-auto divide-y divide-gray-100 rounded-md border dark:divide-zinc-800">
            {candidateTrainees.length === 0 ? (
              <EmptyState title="No eligible trainees found matching your search." />
            ) : (
              candidateTrainees.map((trainee) => {
                const isSelected = selectedUserId === trainee.id;

                return (
                  <div
                    key={trainee.id}
                    onClick={() => setSelectedUserId(trainee.id)}
                    className={`p-2.5 flex items-center justify-between text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-blue-50 dark:bg-blue-950/40 border-l-4 border-blue-600"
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
                        <span className="text-[10px] text-gray-400">
                          Current: {trainee.squad.name}
                        </span>
                      ) : (
                        <span className="text-[10px] text-amber-600 font-bold">Unassigned</span>
                      )}
                      <ChoiceInput
                        type="radio"
                        checked={isSelected}
                        onChange={() => setSelectedUserId(trainee.id)}
                        controlClassName="cursor-pointer text-blue-600"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-gray-100 pt-2 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTargetSquad(null)}
              className="border-gray-300 text-gray-600 dark:border-zinc-700 dark:text-gray-300"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primaryBlue"
              size="sm"
              className="cursor-pointer px-4"
              disabled={!selectedUserId || isSubmittingTrainee}
              onClick={handleAssignTrainee}
            >
              {isSubmittingTrainee ? "Adding..." : "Add to Group"}
            </Button>
          </div>
        </EditorPanel>
      )}

      {/* Groups List & Trainee Members */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {squads.map((squad) => {
          // Trainees belonging to this group
          const squadMembers = userList.filter(
            (u) => u.squadId === squad.id || u.squad?.id === squad.id
          );

          return (
            <div
              key={squad.id}
              className="p-4 rounded-lg border border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs space-y-3"
            >
              {/* Group Title Bar */}
              <div className="flex items-center justify-between gap-2 border-b pb-2.5 border-gray-100 dark:border-zinc-800">
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-gray-100">
                    {squad.name}
                  </h3>
                  <p className="text-[11px] text-gray-500 line-clamp-1">
                    {squad.description || "Training group curriculum & problem sheets."}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  <StatusPill
                    color="blue"
                    className="dark:border-blue-900/60 dark:text-sky-300"
                  >
                    {squadMembers.length} Trainees
                  </StatusPill>

                  <Button
                    type="button"
                    variant="primaryBlue"
                    size="sm"
                    className="font-bold shadow-2xs"
                    onClick={() => {
                      setTargetSquad(squad);
                      setSelectedUserId("");
                    }}
                    title="Add trainee to this group"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>+ Add</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-gray-300 font-semibold text-gray-700 hover:bg-amber-50 hover:text-amber-600 dark:border-zinc-700 dark:text-gray-200 dark:hover:bg-amber-950/40"
                    onClick={() => handleOpenEdit(squad)}
                    title="Edit Group Name & Description"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                    <span>Edit</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="border-red-200 font-semibold text-red-600 hover:bg-red-50 hover:text-red-600 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                    disabled={deletingSquadId === squad.id}
                    onClick={() => handleDeleteGroup(squad)}
                    title="Remove Group"
                  >
                    {deletingSquadId === squad.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>Remove</span>
                  </Button>
                </div>
              </div>

              {/* Members List */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
                  Enrolled Trainees ({squadMembers.length}):
                </span>

                {squadMembers.length === 0 ? (
                  <p className="text-xs text-gray-400 italic py-2 text-center bg-gray-50/50 dark:bg-zinc-800/30 rounded border border-dashed border-gray-200 dark:border-zinc-800">
                    No trainees assigned to this group yet. Click &quot;+ Add Trainee&quot; to enroll members.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-zinc-800/60 max-h-48 overflow-y-auto">
                    {squadMembers.map((member) => (
                      <div
                        key={member.id}
                        className="py-1.5 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <GraduationCap className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="font-bold text-gray-900 dark:text-gray-100 truncate">
                            {member.name}
                          </span>
                          <span className="text-[10px] font-mono text-gray-400 truncate">
                            {member.cfHandle ? `@${member.cfHandle}` : member.email}
                          </span>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-gray-400 hover:text-red-600"
                          onClick={() => handleRemoveTrainee(member.id, member.name, squad.id)}
                          title="Remove from group"
                        >
                          <X className="w-3.5 h-3.5" />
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
    </div>
  );
}
