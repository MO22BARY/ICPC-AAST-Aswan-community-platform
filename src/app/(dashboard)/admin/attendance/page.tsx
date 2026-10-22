// src/app/(dashboard)/admin/attendance/page.tsx
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";
import { canTakeAttendance } from "@/lib/roles";
import { InstructorAttendance } from "@/components/master-plan/InstructorAttendance";
import { AdminAttendanceStaff } from "@/components/dashboard/AdminAttendanceStaff";
import { type AttendanceTrainee } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/data-display/status-pill";
import { ArrowLeft, Globe, Settings, Users } from "lucide-react";
import { getServerTimeDate, SERVER_UTC_OFFSET_MS } from "@/lib/server-time";

export const metadata = {
  title: "Admin Attendance Panel | ICPC AAST Aswan",
  description: "Record which trainees attended each community session.",
};

export default async function AdminAttendancePage({
  searchParams,
}: {
  searchParams?: { date?: string };
}) {
  const session = await getServerSession(authOptions);
  if (!session || !canTakeAttendance(session.user.role)) {
    redirect("/login");
  }
  const isAdmin = session.user.role === Role.ADMIN;

  const [users, squads] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        squadId: true,
        cfHandle: true,
        isVerified: true,
        createdAt: true,
        squad: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.squad.findMany({
      include: {
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const totalTrainees = users.filter((u) => u.role === Role.TRAINEE).length;
  const totalGroups = squads.length;

  // Attendance is recorded for trainees only — the POST route rejects any
  // other role, so staff accounts must not appear in this roster either.
  const dbTrainees: AttendanceTrainee[] = users
    .filter((u) => u.role === Role.TRAINEE)
    .map((u) => {
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        group: u.squad?.name || "Unassigned",
        cfHandle: u.cfHandle || "",
      };
    });

  const serverNow = getServerTimeDate();
  const requestedDate =
    searchParams?.date && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date)
      ? searchParams.date
      : `${serverNow.getFullYear()}-${String(serverNow.getMonth() + 1).padStart(2, "0")}-${String(serverNow.getDate()).padStart(2, "0")}`;
  const [year, month, day] = requestedDate.split("-").map(Number);
  const todayStart = new Date(
    Date.UTC(
      year,
      month - 1,
      day
    ) - SERVER_UTC_OFFSET_MS
  );
  const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

  const todaySession = await prisma.communitySession.findFirst({
    where: { date: { gte: todayStart, lt: tomorrowStart } },
    orderBy: { date: "asc" },
  });

  const todayCommunitySession =
    todaySession ||
    (await prisma.communitySession.create({
      data: {
        title: `Training Session — ${requestedDate}`,
        date: todayStart,
        description: "Daily attendance session",
        instructorId: session.user.id,
      },
    }));

  const communitySessions = await prisma.communitySession.findMany({
    where: { id: todayCommunitySession.id },
    include: { attendances: true },
  });
  const persistedSessions = communitySessions.map((communitySession) => ({
    id: communitySession.id,
    title: communitySession.title,
    date: communitySession.date.toISOString().slice(0, 10),
    group: "",
    level: communitySession.level,
    instructor: communitySession.instructorId,
    description: communitySession.description || "",
    isBootcamp: communitySession.isBootcamp,
    attendees: communitySession.attendances.map((attendance) => ({
      traineeId: attendance.userId,
      present: attendance.present,
      markedAt: attendance.markedAt.toISOString(),
    })),
  }));

  return (
    <div className="space-y-4 font-sans">
      {/* Admin Panel Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 pb-3">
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
              {totalTrainees} Trainees
            </Badge>
            <Badge variant="outline" className="text-[11px] font-mono px-2 py-0.5">
              {totalGroups} {totalGroups === 1 ? "Group" : "Groups"}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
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
        sessions={persistedSessions}
        trainees={dbTrainees}
        selectedDate={requestedDate}
        canEditSession={isAdmin}
      />

      {isAdmin && (
        <AdminAttendanceStaff
          currentUserId={session.user.id}
          staff={users
            .filter((u) => u.role !== Role.TRAINEE)
            .map((u) => ({ id: u.id, name: u.name, role: u.role }))}
          trainees={dbTrainees.map((u) => ({
            id: u.id,
            name: u.name,
            role: "TRAINEE",
            cfHandle: u.cfHandle,
            group: u.group,
          }))}
        />
      )}
    </div>
  );
}
