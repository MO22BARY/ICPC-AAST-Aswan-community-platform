// src/components/dashboard/AdminStaffRolesManager.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserCog } from "lucide-react";
import { apiErrorMessage } from "@/lib/api-error";
import { roleLabel, STAFF_ROLES, STAFF_TOOLS, toolsFor } from "@/lib/roles";
import { StatusPill } from "@/components/data-display/status-pill";
import { FOUNDER_USERNAME } from "@/lib/founder";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsList, SettingsPanel, SettingsRow } from "@/components/layout/settings-list";
import { Toast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { TraineePicker } from "@/components/forms/trainee-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface StaffRoleRecord {
  id: string;
  name: string;
  role: string;
  cfHandle?: string | null;
  group?: string;
}

interface AdminStaffRolesManagerProps {
  staff: StaffRoleRecord[];
  trainees: StaffRoleRecord[];
  currentUserId: string;
  /** Only the founder hands out staff roles; the API refuses everyone else. */
  canAssign: boolean;
}

const ROLE_OPTIONS = [...STAFF_ROLES, "TRAINEE"];

function toolNames(role: string): string {
  const tools = toolsFor(role);
  if (tools.length === Object.keys(STAFF_TOOLS).length) return "Every section";
  return tools.map((tool) => STAFF_TOOLS[tool].label).join(" · ");
}

export function AdminStaffRolesManager({
  staff,
  trainees,
  currentUserId,
  canAssign,
}: AdminStaffRolesManagerProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [traineeId, setTraineeId] = useState("");
  const [grantRole, setGrantRole] = useState("OPERATION");

  async function saveRole(id: string, name: string, role: string): Promise<boolean> {
    setPendingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFeedback({ text: apiErrorMessage(data, `Could not update ${name}.`), ok: false });
        return false;
      }
      router.refresh();
      setFeedback({ text: `${name}: ${roleLabel(role)} from now on.`, ok: true });
      return true;
    } catch {
      setFeedback({ text: "Network error updating role.", ok: false });
      return false;
    } finally {
      setPendingId(null);
    }
  }

  return (
    <SettingsPanel>
      <SectionHeader
        icon={UserCog}
        title="Staff roles"
        subtitle={canAssign ? "Each role opens its own tools." : `Only ${FOUNDER_USERNAME} changes these.`}
      />

      {feedback && (
        <Toast variant={feedback.ok ? "success" : "error"} onDismiss={() => setFeedback(null)}>
          {feedback.text}
        </Toast>
      )}

      <SettingsList>
        {staff.map((member) => (
          <SettingsRow
            key={member.id}
            title={member.name}
            badges={
              member.id === currentUserId && (
                <span className="text-xs text-gray-500 dark:text-gray-400">(you)</span>
              )
            }
            meta={toolNames(member.role)}
            actions={
              // The founder's own role is never changed here either.
              !canAssign || member.id === currentUserId ? (
                <StatusPill color="sky">{roleLabel(member.role)}</StatusPill>
              ) : (
                <>
                  {pendingId === member.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600 dark:text-sky-400" />
                  )}
                  <Select
                    value={member.role}
                    disabled={pendingId !== null}
                    onValueChange={(role) => saveRole(member.id, member.name, role)}
                  >
                    <SelectTrigger aria-label={`Role of ${member.name}`} className="h-8 w-[120px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_OPTIONS.map((role) => (
                        <SelectItem key={role} value={role}>
                          {roleLabel(role)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              )
            }
          />
        ))}
      </SettingsList>

      {canAssign && trainees.length > 0 && (
        <div className="space-y-2 border-t border-gray-200 pt-5 dark:border-zinc-800">
          <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">Give a trainee a staff role</h3>
          {/* A picker over the whole roster beats a dropdown nobody can scan, and the
              separate button keeps a role change one deliberate click from a misclick. */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <TraineePicker
              trainees={trainees}
              value={traineeId}
              onChange={setTraineeId}
              disabled={pendingId !== null}
              size="sm"
              placeholder="Search by name or CF handle"
              className="min-w-0 flex-1"
            />
            <div className="flex shrink-0 items-center gap-2">
              <Select value={grantRole} onValueChange={setGrantRole} disabled={pendingId !== null}>
                <SelectTrigger aria-label="Staff role to give" className="h-9 w-[130px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAFF_ROLES.filter((role) => role !== "ADMIN").map((role) => (
                    <SelectItem key={role} value={role}>
                      {roleLabel(role)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={!traineeId || pendingId !== null}
                onClick={async () => {
                  const trainee = trainees.find((t) => t.id === traineeId);
                  if (!trainee) return;
                  if (await saveRole(trainee.id, trainee.name, grantRole)) setTraineeId("");
                }}
                className="font-bold"
              >
                Give access
              </Button>
            </div>
          </div>
        </div>
      )}
    </SettingsPanel>
  );
}
