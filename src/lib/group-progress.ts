// src/lib/group-progress.ts
// How each member of a training group is doing, for the coach who follows them.
import { Platform } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { cairoDateString } from "@/lib/server-time";
import { campOpensAt, scopeOf } from "@/lib/training-scope";

/** Training days a coach sees at once. */
export const SESSIONS_SHOWN = 6;
/** Days looked back through to find them. */
const SESSIONS_READ = 40;
/** Missing this many of the latest training days in a row asks for a call. */
export const MISSED_LIMIT = 2;
/** A trainee with sheets to solve and nothing solved for this long asks for one too. */
export const QUIET_DAYS = 14;

const DAY_MS = 86_400_000;

export interface MemberProgress {
  id: string;
  username: string;
  name: string;
  /** null when no Codeforces handle is linked. */
  handle: string | null;
  /** The group's latest training days since this member joined, newest first. */
  sessions: { day: string; present: boolean }[];
  lastSolvedAt: string | null;
  solved: number;
  /** Why the coach should ask about them; empty when all is well. */
  concerns: ("sessions" | "solves" | "handle")[];
}

export interface GroupProgress {
  /** Problems on the group's own sheets. For a camp group those are the camp's, once it starts. */
  problems: number;
  members: MemberProgress[];
}

export interface ProgressInput {
  now: Date;
  members: { id: string; username: string; name: string; createdAt: Date; handle: string | null }[];
  /** Newest first, each with everybody who was present. */
  sessions: { date: Date; present: string[] }[];
  /** Sheet problems and who solved each of them. */
  problems: string[];
  solves: { userId: string; problem: string; at: Date }[];
}

/** The people to ask about come first: more concerns, then fewer days attended, then the longest silence. */
export function groupProgress({ now, members, sessions, problems, solves }: ProgressInput): GroupProgress {
  const ids = new Set(members.map((member) => member.id));
  // A day with hardly any of them was another group's, with a visitor or two: nobody missed it.
  const turnout = Math.ceil(members.length / 10);
  const days = sessions
    .map((session) => ({
      date: session.date,
      day: cairoDateString(session.date),
      present: new Set(session.present.filter((id) => ids.has(id))),
    }))
    .filter((session) => session.present.size >= Math.max(1, turnout));

  const assigned = new Set(problems);
  const solved = new Map<string, Set<string>>();
  const latest = new Map<string, Date>();
  for (const solve of solves) {
    if (!assigned.has(solve.problem)) continue;
    solved.set(solve.userId, (solved.get(solve.userId) ?? new Set()).add(solve.problem));
    const last = latest.get(solve.userId);
    if (!last || solve.at > last) latest.set(solve.userId, solve.at);
  }

  const rows = members.map((member) => {
    const joined = cairoDateString(member.createdAt);
    const attended = days
      .filter((session) => session.day >= joined || session.present.has(member.id))
      .slice(0, SESSIONS_SHOWN)
      .map((session) => ({ day: session.day, present: session.present.has(member.id) }));
    const done = solved.get(member.id)?.size ?? 0;
    const last = latest.get(member.id) ?? null;
    const quietSince = last ?? member.createdAt;

    const concerns: MemberProgress["concerns"] = [];
    const latestDays = attended.slice(0, MISSED_LIMIT);
    if (latestDays.length === MISSED_LIMIT && latestDays.every((session) => !session.present)) {
      concerns.push("sessions");
    }
    if (done < assigned.size && now.getTime() - quietSince.getTime() >= QUIET_DAYS * DAY_MS) {
      concerns.push("solves");
    }
    if (!member.handle) concerns.push("handle");

    return {
      attendance: attended.length ? attended.filter((session) => session.present).length / attended.length : 1,
      quiet: quietSince.getTime(),
      row: {
        id: member.id,
        username: member.username,
        name: member.name,
        handle: member.handle,
        sessions: attended,
        lastSolvedAt: last?.toISOString() ?? null,
        solved: done,
        concerns,
      },
    };
  });

  rows.sort(
    (a, b) =>
      b.row.concerns.length - a.row.concerns.length ||
      a.attendance - b.attendance ||
      a.quiet - b.quiet ||
      a.row.name.localeCompare(b.row.name)
  );
  return { problems: assigned.size, members: rows.map(({ row }) => row) };
}

/** null when there is no such group. */
export async function loadGroupProgress(squadId: string): Promise<GroupProgress | null> {
  const squad = await prisma.squad.findUnique({
    where: { id: squadId },
    select: {
      name: true,
      campLevel: true,
      members: { select: { id: true, username: true, name: true, createdAt: true, cfHandle: true } },
    },
  });
  if (!squad) return null;

  const inSquad = { squadId };
  // A camp group's coach follows the camp; the older sheets came at different levels.
  const opensAt = squad.campLevel === null ? null : await campOpensAt();
  const parts = scopeOf({ squad }, opensAt === null || new Date() >= opensAt).filter(
    (part) => part.camp === (squad.campLevel !== null)
  );
  const [sessions, tasks, submissions] = await Promise.all([
    prisma.communitySession.findMany({
      where: { attendances: { some: { present: true, user: inSquad } } },
      orderBy: { date: "desc" },
      take: SESSIONS_READ,
      select: {
        date: true,
        attendances: { where: { present: true, user: inSquad }, select: { userId: true } },
      },
    }),
    prisma.task.findMany({
      where: { sheet: { OR: parts } },
      select: {
        id: true,
        platform: true,
        problemUrl: true,
        progress: {
          where: { isCompleted: true, user: inSquad },
          select: { userId: true, completedAt: true },
        },
      },
    }),
    prisma.submission.findMany({
      where: { platform: Platform.CODEFORCES, user: inSquad },
      select: { userId: true, problemId: true, solvedAt: true },
    }),
  ]);

  // As on the sheets themselves: a public problem counts when Codeforces accepted it,
  // a private one when it is ticked.
  const problems: string[] = [];
  const solves: ProgressInput["solves"] = [];
  for (const task of tasks) {
    const publicId = task.platform === Platform.CODEFORCES ? buildProblemIdFromUrl(task.problemUrl) : null;
    problems.push(publicId ?? task.id);
    if (task.platform === Platform.CODEFORCES) continue;
    for (const tick of task.progress) {
      if (tick.completedAt) solves.push({ userId: tick.userId, problem: task.id, at: tick.completedAt });
    }
  }
  for (const row of submissions) {
    solves.push({ userId: row.userId, problem: row.problemId, at: row.solvedAt });
  }

  return groupProgress({
    now: new Date(),
    members: squad.members.map(({ cfHandle, ...member }) => ({ ...member, handle: cfHandle })),
    sessions: sessions.map((session) => ({
      date: session.date,
      present: session.attendances.map((row) => row.userId),
    })),
    problems,
    solves,
  });
}
