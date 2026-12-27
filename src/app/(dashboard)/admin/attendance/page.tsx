// src/app/(dashboard)/admin/attendance/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { canTakeAttendance, isStaff, traineeWhere } from "@/lib/roles";
import { InstructorAttendance } from "@/components/master-plan/InstructorAttendance";
import { type AttendanceTrainee } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/data-display/status-pill";
import { Globe, Settings, Users } from "lucide-react";
import { readAttendanceDay } from "@/lib/attendance-day";
import { cairoDateString, isCalendarDate } from "@/lib/server-time";
import { pageTitle } from "@/config/community";

export const metadata = {
  title: pageTitle("Admin Attendance Panel"),
  description: "Record which trainees attended each community session.",
};

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session || !canTakeAttendance(session.user.role)) {
    redirect("/login");
  }
  const isAdmin = session.user.role === Role.ADMIN;

  const today = cairoDateString();
  // A day that has not come has no attendance to take, so a future ?date= opens today.
  // Dates are ISO, so they compare.
  const requested = (await searchParams).date;
  const date = requested && isCalendarDate(requested) && requested <= today ? requested : today;

  const [users, squads, day] = await Promise.all([
    // Attendance is recorded for trainees — anyone whose role says TRAINEE, plus a
    // staff account the owner put in a training group, which makes him a trainee too.
    prisma.user.findMany({
      where: traineeWhere(),
      select: { id: true, name: true, cfHandle: true, squad: { select: { name: true } } },
    }),
    prisma.squad.findMany({ select: { name: true }, orderBy: { createdAt: "asc" } }),
    readAttendanceDay(date),
  ]);

  const trainees: AttendanceTrainee[] = users
    .map((user) => ({
      id: user.id,
      name: user.name,
      group: user.squad?.name || "Unassigned",
      cfHandle: user.cfHandle || "",
    }))
    // By name, the order somebody looks a person up in.
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-4 font-sans">
      {/* Admin Panel Header */}
      <div className="scenery-heading flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <StatusPill color={isAdmin ? "emerald" : "sky"} uppercase className={isAdmin ? "dark:border-emerald-800" : undefined}>
              {isAdmin ? "Admin Panel" : "Operations"}
            </StatusPill>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
              Attendance Manager
            </h1>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
            <Badge variant="secondary" className="text-[11px] font-mono px-2 py-0.5">
              <Users className="w-3 h-3 mr-1 text-sky-600" />
              {trainees.length} {trainees.length === 1 ? "Trainee" : "Trainees"}
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono px-2 py-0.5">
              {squads.length} {squads.length === 1 ? "Group" : "Groups"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Every staff role has a section of his own on that page now, so the way
           *  back is not the Admin's alone. */}
          {isStaff(session.user.role) && (
            <Button asChild size="sm" variant="outline" className="h-8 text-xs">
              <Link href="/admin" className="flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Community Settings</span>
              </Link>
            </Button>
          )}

          <Button asChild size="sm" variant="outline" className="h-8 text-xs">
            <Link href="/" className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Feed</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Official English Attendance Component */}
      <InstructorAttendance
        key={date}
        date={date}
        today={today}
        trainees={trainees}
        groups={squads.map((squad) => squad.name)}
        present={day.present}
        isBootcamp={day.isBootcamp}
        canEditSession={isAdmin}
      />
    </div>
  );
}
