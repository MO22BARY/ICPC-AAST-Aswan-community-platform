// src/components/master-plan/AdminAttendanceManager.tsx
"use client";

import React, { useState } from "react";
import {
  TraineeMasterRecord,
  MasterPlanSession,
  MasterXpTransaction,
  TrainingGroup,
  INITIAL_MASTER_SESSIONS,
  INITIAL_TRAINING_GROUPS,
} from "@/lib/master-plan-data";
import { InstructorAttendance } from "@/components/master-plan/InstructorAttendance";
import { CheckCircle2, AlertCircle } from "lucide-react";

interface AdminAttendanceManagerProps {
  initialSessions?: MasterPlanSession[];
  trainees: TraineeMasterRecord[];
  groups?: TrainingGroup[];
}

export function AdminAttendanceManager({
  initialSessions = INITIAL_MASTER_SESSIONS,
  trainees,
  groups = INITIAL_TRAINING_GROUPS,
}: AdminAttendanceManagerProps) {
  const [sessions, setSessions] = useState<MasterPlanSession[]>(initialSessions);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(true);

  const handleUpdateAttendance = async (
    sessionId: string,
    updatedAttendees: { traineeId: string; present: boolean; activeInSession: boolean }[],
    _newTransactions: MasterXpTransaction[]
  ) => {
    setStatusMessage("Saving attendance records and synchronizing XP ledger...");
    setIsSuccess(true);

    try {
      const session = sessions.find((s) => s.id === sessionId);
      const sessionTitle = session?.title || "Community Training Session";

      // Call API for each attendee to record in database / XP engine
      const promises = updatedAttendees.map((att) =>
        fetch("/api/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId,
            sessionTitle,
            userId: att.traineeId,
            present: att.present,
            activeInSession: att.activeInSession,
          }),
        }).then((res) => res.json().catch(() => ({})))
      );

      await Promise.all(promises);

      // Update local sessions state
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            attendees: updatedAttendees.map((att) => ({
              ...att,
              markedAt: new Date().toISOString(),
            })),
          };
        })
      );

      setIsSuccess(true);
      setStatusMessage(
        `Attendance updated successfully for ${updatedAttendees.length} trainees! XP rewards synchronized to ledger.`
      );
    } catch {
      setIsSuccess(false);
      setStatusMessage("Attendance saved locally. Network request to sync database had a transient error.");
    } finally {
      setTimeout(() => {
        setStatusMessage(null);
      }, 5000);
    }
  };

  return (
    <div className="space-y-4">
      {statusMessage && (
        <div
          className={`p-3 rounded border text-xs flex items-center gap-2 ${
            isSuccess
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
              : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200"
          }`}
        >
          {isSuccess ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          )}
          <span>{statusMessage}</span>
        </div>
      )}

      <InstructorAttendance
        sessions={sessions}
        trainees={trainees}
        groups={groups}
        onUpdateAttendance={handleUpdateAttendance}
      />
    </div>
  );
}
