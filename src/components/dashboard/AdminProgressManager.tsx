// src/components/dashboard/AdminProgressManager.tsx
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity } from "lucide-react";
import { StatusPill } from "@/components/data-display/status-pill";
import { EmptyState } from "@/components/feedback/empty-state";
import { LoadFailed } from "@/components/feedback/load-failed";
import { Spinner } from "@/components/feedback/spinner";
import { SectionHeader } from "@/components/layout/section-header";
import { SettingsPanel } from "@/components/layout/settings-list";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { SquadRecord } from "@/components/dashboard/AdminGroupsManager";
import type { GroupProgress, MemberProgress } from "@/lib/group-progress";
import { cairoDateString } from "@/lib/server-time";
import { cn } from "@/lib/utils";

const DAY_MS = 86_400_000;

/** Lab days, not 24 hours: a solve last night is "Yesterday" this morning. */
function daysAgo(at: string): string {
  const days = Math.round(
    (Date.parse(cairoDateString()) - Date.parse(cairoDateString(new Date(at)))) / DAY_MS
  );
  if (days <= 0) return "Today";
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

function concernLabel(concern: MemberProgress["concerns"][number], member: MemberProgress): string {
  if (concern === "handle") return "No Codeforces handle";
  if (concern === "solves") return member.lastSolvedAt ? "Stopped solving" : "Never solved";
  const back = member.sessions.findIndex((session) => session.present);
  return back === -1 ? `Missed all ${member.sessions.length} sessions` : `Missed the last ${back} sessions`;
}

/** One group at a time, the trainees a coach should ask about first. */
export function AdminProgressManager({ squads }: { squads: SquadRecord[] }) {
  const [squadId, setSquadId] = useState(squads[0]?.id ?? "");
  const [progress, setProgress] = useState<GroupProgress | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback((id: string, signal?: AbortSignal) => {
    setProgress(null);
    setFailed(false);
    fetch(`/api/squads/${id}/progress`, { cache: "no-store", signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then(setProgress)
      .catch(() => {
        if (!signal?.aborted) setFailed(true);
      });
  }, []);

  useEffect(() => {
    if (!squadId) return;
    const control = new AbortController();
    load(squadId, control.signal);
    return () => control.abort();
  }, [squadId, load]);

  const concerning = progress?.members.filter((member) => member.concerns.length > 0).length ?? 0;

  return (
    <SettingsPanel>
      <SectionHeader
        icon={Activity}
        title="Progress"
        subtitle={
          !progress || progress.members.length === 0
            ? "Attendance and solves of each group."
            : concerning === 0
              ? "Everybody is on track."
              : `${concerning} of ${progress.members.length} need a word from a coach. They come first.`
        }
        actions={
          squads.length > 0 && (
            <Select value={squadId} onValueChange={setSquadId}>
              <SelectTrigger aria-label="Group" className="h-9 w-52 text-xs font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {squads.map((squad) => (
                  <SelectItem key={squad.id} value={squad.id}>
                    {squad.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      />

      {squads.length === 0 ? (
        <EmptyState title="There are no groups yet." />
      ) : failed ? (
        <LoadFailed what="The group" onRetry={() => load(squadId)} />
      ) : !progress ? (
        <div className="flex justify-center py-10 text-gray-500 dark:text-gray-400">
          <Spinner label="Loading the group..." />
        </div>
      ) : progress.members.length === 0 ? (
        <EmptyState title="Nobody is in this group yet." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="px-2 sm:px-3">Trainee</TableHead>
              <TableHead className="px-2 sm:px-3">Sessions</TableHead>
              <TableHead className="px-2 sm:px-3">Last solve</TableHead>
              <TableHead className="px-2 text-right sm:px-3">Sheets</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {progress.members.map((member) => (
              <ProgressRow key={member.id} member={member} problems={progress.problems} />
            ))}
          </TableBody>
        </Table>
      )}
    </SettingsPanel>
  );
}

function ProgressRow({ member, problems }: { member: MemberProgress; problems: number }) {
  const attended = member.sessions.filter((session) => session.present).length;
  const cell = "px-2 py-3 sm:px-3";
  return (
    <TableRow>
      <TableCell className={cell}>
        <Link
          href={`/profile/${encodeURIComponent(member.username)}`}
          className="cf-nav-tab text-[13px] font-bold text-gray-900 hover:text-sky-700 dark:text-gray-100 dark:hover:text-sky-300"
        >
          <bdi>{member.name}</bdi>
        </Link>
        {member.concerns.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {member.concerns.map((concern) => (
              <StatusPill key={concern} color="amber" className="font-sans font-semibold">
                {concernLabel(concern, member)}
              </StatusPill>
            ))}
          </div>
        )}
      </TableCell>
      <TableCell className={cn(cell, "whitespace-nowrap")}>
        {member.sessions.length === 0 ? (
          <span className="text-muted-foreground">None yet</span>
        ) : (
          <div className="flex items-center gap-2.5">
            <span className="font-mono font-bold text-gray-900 dark:text-gray-100">
              {attended}/{member.sessions.length}
            </span>
            {/* Oldest first, so the latest session is where the eye ends. */}
            <span className="hidden gap-1 sm:flex" aria-hidden="true">
              {[...member.sessions].reverse().map((session) => (
                <span
                  key={session.day}
                  title={`${session.day}: ${session.present ? "present" : "absent"}`}
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    session.present ? "bg-emerald-500" : "bg-gray-300 dark:bg-zinc-600"
                  )}
                />
              ))}
            </span>
          </div>
        )}
      </TableCell>
      <TableCell className={cn(cell, "text-gray-700 dark:text-gray-300 sm:whitespace-nowrap")}>
        {member.lastSolvedAt ? daysAgo(member.lastSolvedAt) : <span className="text-muted-foreground">Never</span>}
      </TableCell>
      <TableCell className={cn(cell, "text-right font-mono")}>
        {problems === 0 ? (
          <span className="font-sans text-muted-foreground">No sheets</span>
        ) : (
          <>
            <b className="text-gray-900 dark:text-gray-100">{Math.floor((member.solved / problems) * 100)}%</b>
            <span className="block text-[11px] text-muted-foreground">
              {member.solved}/{problems}
            </span>
          </>
        )}
      </TableCell>
    </TableRow>
  );
}
