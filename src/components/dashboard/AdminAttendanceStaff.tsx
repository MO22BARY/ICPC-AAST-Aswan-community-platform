// src/components/dashboard/AdminAttendanceStaff.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck } from "lucide-react";
import { roleLabel } from "@/lib/roles";
import { SectionHeader } from "@/components/layout/section-header";
import { AlertBanner } from "@/components/feedback/alert-banner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface StaffRecord {
  id: string;
  name: string;
  role: string;
}

interface AdminAttendanceStaffProps {
  staff: StaffRecord[];
  trainees: StaffRecord[];
  currentUserId: string;
}

const ROLE_OPTIONS = ["ADMIN", "OPERATION", "TRAINEE"];

export function AdminAttendanceStaff({
  staff,
  trainees,
  currentUserId,
}: AdminAttendanceStaffProps) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveRole(id: string, name: string, role: string) {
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
        return;
      }
      router.refresh();
    } catch {
      setError("Network error updating role.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <SectionHeader
        icon={ShieldCheck}
        title="Attendance staff"
        subtitle="Operations accounts take attendance only — everything else stays with admins."
      />

      {error && <AlertBanner variant="error" onDismiss={() => setError(null)}>{error}</AlertBanner>}

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {staff.map((member) => (
          <div key={member.id} className="flex items-center justify-between gap-3 py-2">
            <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
              {member.name}
              {member.id === currentUserId && (
                <span className="ml-1 text-[10px] font-normal text-slate-400">(you)</span>
              )}
            </span>
            <div className="flex items-center gap-2">
              {pendingId === member.id && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-500" />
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
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Give a trainee attendance access
          </span>
          <Select
            value=""
            disabled={pendingId !== null}
            onValueChange={(id) => {
              const trainee = trainees.find((t) => t.id === id);
              if (trainee) saveRole(trainee.id, trainee.name, "OPERATION");
            }}
          >
            <SelectTrigger className="h-8 w-[200px] text-xs">
              <SelectValue placeholder="Choose trainee" />
            </SelectTrigger>
            <SelectContent>
              {trainees.map((trainee) => (
                <SelectItem key={trainee.id} value={trainee.id}>
                  {trainee.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </section>
  );
}
