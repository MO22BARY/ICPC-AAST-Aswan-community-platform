// src/components/dashboard/AdminStaffRolesManager.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, UserCog } from "lucide-react";
import { roleLabel, STAFF_ROLES, STAFF_TOOLS, toolsFor } from "@/lib/roles";
import { SectionHeader } from "@/components/layout/section-header";
import { AlertBanner } from "@/components/feedback/alert-banner";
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
}

const ROLE_OPTIONS = [...STAFF_ROLES, "TRAINEE"];

export function AdminStaffRolesManager({
  staff,
  trainees,
  currentUserId,
}: AdminStaffRolesManagerProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [traineeId, setTraineeId] = useState("");
  const [grantRole, setGrantRole] = useState("OPERATION");

  async function saveRole(id: string, name: string, role: string): Promise<boolean> {
    setPendingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(typeof data.error === "string" ? data.error : `Could not update ${name}.`);
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("Network error updating role.");
      return false;
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <SectionHeader icon={UserCog} title="Staff roles" />
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Admin runs every section but the community titles. Operation takes
        attendance, rooms, groups and XP; Training runs Materials and the
        Challenge; Scientific owns the Sheets.
      </p>

      {error && (
        <AlertBanner variant="error" onDismiss={() => setError(null)}>
          {error}
        </AlertBanner>
      )}

      <div className="divide-y divide-gray-100 dark:divide-zinc-800">
        {staff.map((member) => (
          <div key={member.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-xs font-bold text-gray-900 dark:text-zinc-100">
              {member.name}
              {member.id === currentUserId && (
                <span className="ml-1 text-[10px] font-normal text-gray-500 dark:text-gray-400">(you)</span>
              )}
              <span className="ml-1 block truncate text-[10px] font-normal text-gray-500 dark:text-zinc-500">
                {toolsFor(member.role)
                  .map((tool) => STAFF_TOOLS[tool].label)
                  .join(" · ")}
              </span>
            </span>
            <div className="flex shrink-0 items-center gap-2">
              {pendingId === member.id && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600 dark:text-sky-400" />
              )}
              <Select
                value={member.role}
                disabled={pendingId !== null}
                onValueChange={(role) => saveRole(member.id, member.name, role)}
              >
                <SelectTrigger className="h-8 w-[130px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((role) => (
                    <SelectItem
                      key={role}
                      value={role}
                      disabled={member.id === currentUserId && role !== "ADMIN"}
                    >
                      {roleLabel(role)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ))}
      </div>

      {trainees.length > 0 && (
        <div className="space-y-2 border-t border-gray-100 pt-3 dark:border-zinc-800">
          <span className="text-[11px] text-gray-500 dark:text-zinc-400">
            Give a trainee a staff role
          </span>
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
                <SelectTrigger className="h-9 w-[130px] text-xs">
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
    </section>
  );
}
