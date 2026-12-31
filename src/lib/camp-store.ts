// src/lib/camp-store.ts
// Reads and writes camp requests. Accepting one moves its member into the camp group of the
// level the reviewer picked; the group is made the first time somebody is put in it.
import { Platform, Prisma } from "@prisma/client";
import { COMMUNITY } from "@/config/community";
import {
  campReminder,
  chatFor,
  checkLevel2,
  closingTime,
  isCampOpen,
  parseCampSettings,
  withOpening,
  type CampAnswer,
  type CampMissingRow,
  type CampReminder,
  type CampRequestRow,
  type CampSettings,
  type MyCamp,
  type SolvedByLevel,
} from "@/lib/camp";
import { buildProblemIdFromUrl } from "@/lib/codeforces";
import { prisma } from "@/lib/prisma";
import { traineeWhere } from "@/lib/roles";
import { getWinterCampStartDate } from "@/lib/season";
import { cairoDateString } from "@/lib/server-time";
import { deriveSquadLevel, LEVEL_1, LEVEL_2, type AuthorableLevel } from "@/lib/squad-level";
import { keepStandings } from "@/lib/standings-cache";

const CAMP_SETTINGS_KEY = "camp_registration";

export async function readCampSettings(): Promise<CampSettings | null> {
  const row = await prisma.platformSetting.findUnique({ where: { key: CAMP_SETTINGS_KEY }, select: { value: true } });
  return parseCampSettings(row?.value);
}

export async function saveCampSettings(settings: CampSettings): Promise<void> {
  const value = JSON.stringify(withOpening(settings, await readCampSettings()));
  await prisma.platformSetting.upsert({
    where: { key: CAMP_SETTINGS_KEY },
    create: { key: CAMP_SETTINGS_KEY, value },
    update: { value },
  });
}

/** Every visitor of the front page asks for this, so it is kept until staff change it. */
export const getCampCalendar = keepStandings("camp-1", async () => {
  const [settings, startsOn] = await Promise.all([readCampSettings(), getWinterCampStartDate()]);
  return { settings, startsOn };
});

/** How many sheet problems of each level these members solved. */
export async function countSolved(userIds: string[]): Promise<Map<string, SolvedByLevel>> {
  const counts = new Map(userIds.map((id) => [id, { [LEVEL_1]: 0, [LEVEL_2]: 0 } as SolvedByLevel]));
  if (userIds.length === 0) return counts;

  const tasks = await prisma.task.findMany({
    where: { sheet: { level: { in: [LEVEL_1, LEVEL_2] } } },
    select: { id: true, platform: true, problemUrl: true, sheet: { select: { level: true } } },
  });
  const hasPublic = tasks.some((task) => task.platform === Platform.CODEFORCES);
  const [ticks, submissions] = await Promise.all([
    prisma.taskProgress.findMany({
      where: { userId: { in: userIds }, isCompleted: true },
      select: { userId: true, taskId: true },
    }),
    hasPublic
      ? prisma.submission.findMany({
          where: { userId: { in: userIds }, platform: Platform.CODEFORCES },
          select: { userId: true, problemId: true },
        })
      : [],
  ]);

  // As on the sheets themselves: a public problem counts when Codeforces accepted it, a private
  // one when it is ticked, and a problem on two sheets of a level is one problem.
  const done = new Set([
    ...ticks.map((tick) => `${tick.userId} ${tick.taskId}`),
    ...submissions.map((row) => `${row.userId} ${row.problemId}`),
  ]);
  for (const level of [LEVEL_1, LEVEL_2] as const) {
    const problems = new Set<string>();
    for (const task of tasks) {
      if (task.sheet.level !== level) continue;
      const publicId = task.platform === Platform.CODEFORCES ? buildProblemIdFromUrl(task.problemUrl) : null;
      problems.add(publicId ?? task.id);
    }
    for (const [userId, solved] of counts) {
      for (const problem of problems) if (done.has(`${userId} ${problem}`)) solved[level]++;
    }
  }
  return counts;
}

const memberSelect = {
  id: true,
  name: true,
  cfHandle: true,
  isVerified: true,
  squadId: true,
  squad: { select: { name: true, campLevel: true } },
} satisfies Prisma.UserSelect;

async function readMyCamp(userId: string, settings: CampSettings | null): Promise<MyCamp | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { ...memberSelect, campRegistration: true },
  });
  if (!user) return null;
  const request = user.campRegistration;
  const campLevel = user.squad?.campLevel ?? null;
  // Staff can also put somebody in a camp group by hand; being in it is what counts.
  const state =
    campLevel !== null || request?.status === "ACCEPTED"
      ? "accepted"
      : request?.status === "PENDING"
        ? "pending"
        : request?.status === "REJECTED"
          ? "rejected"
          : "none";
  const from = deriveSquadLevel(user.squad?.name);
  const measured = state !== "accepted" && settings && from !== null;

  return {
    state,
    name: user.name,
    handle: user.cfHandle,
    handleVerified: user.isVerified && !!user.cfHandle,
    level2: measured
      ? checkLevel2(from, (await countSolved([userId])).get(userId)!, settings.level2)
      : { from: null, solved: 0, needed: 0, met: null },
    request: request && {
      university: request.university,
      studyYear: request.studyYear,
      whatsapp: request.whatsapp ?? "",
      level: request.level,
    },
    rejectReason: state === "rejected" ? request!.rejectReason : null,
    group:
      user.squad && campLevel !== null
        ? { name: user.squad.name, level: campLevel, chatUrl: chatFor(settings, campLevel) }
        : null,
  };
}

export async function readCamp(
  userId: string | null,
  { settings, startsOn }: { settings: CampSettings | null; startsOn: string | null },
  now: Date = new Date()
): Promise<CampAnswer> {
  const open = isCampOpen(settings, now);
  const started = startsOn !== null && cairoDateString(now) >= startsOn;
  return {
    // Once the camp runs, a closed registration is no news to whoever stayed out.
    phase: open ? "open" : settings?.closesOn && !started ? "closed" : null,
    closesAt: open ? closingTime(settings!.closesOn!).toISOString() : null,
    startsOn,
    me: userId ? await readMyCamp(userId, settings) : null,
  };
}

/** Something the member or the reviewer can be told as it is. */
export class CampError extends Error {
  constructor(
    message: string,
    readonly status = 409
  ) {
    super(message);
  }
}

export interface CampRequestInput {
  name: string;
  university: string;
  studyYear: string;
  whatsapp: string;
  level: number;
}

/** Sends a request, corrects one that waits, or asks again after a rejection. */
export async function sendCampRequest(
  userId: string,
  { name, level, ...details }: CampRequestInput,
  settings: CampSettings | null,
  now: Date = new Date()
): Promise<void> {
  if (!settings || !isCampOpen(settings, now)) throw new CampError("Registration is closed.");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: memberSelect });
  if (!user) throw new CampError("Account not found.", 404);
  if (user.squad?.campLevel) throw new CampError("You are already in the camp.");
  if (!user.isVerified || !user.cfHandle) throw new CampError("Verify your Codeforces handle first.");

  const from = deriveSquadLevel(user.squad?.name);
  if (level === LEVEL_2 && from !== null) {
    const check = checkLevel2(from, (await countSolved([userId])).get(userId)!, settings.level2);
    if (!check.met) {
      throw new CampError(`Level 2 needs ${check.needed} solved Level ${from} problems. You have ${check.solved}.`);
    }
  }

  const request = { ...details, level };
  try {
    await prisma.$transaction(async (tx) => {
      const waiting = await tx.campRegistration.updateMany({ where: { userId, status: "PENDING" }, data: request });
      if (waiting.count === 0) {
        const again = await tx.campRegistration.updateMany({
          where: { userId, status: "REJECTED" },
          // It joins the end of the line, so its place is the day it was sent again.
          data: { ...request, status: "PENDING", rejectReason: null, reviewedAt: null, reviewedById: null, createdAt: now },
        });
        // For somebody already accepted this breaks on the unique member, and nothing is saved.
        if (again.count === 0) await tx.campRegistration.create({ data: { ...request, userId } });
      }
      if (name !== user.name) await tx.user.update({ where: { id: userId }, data: { name } });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new CampError("Your request was already sent or answered. Reload the page.");
    }
    throw err;
  }
}

/** Takes back a request nobody answered yet. */
export async function withdrawCampRequest(userId: string): Promise<void> {
  const { count } = await prisma.campRegistration.deleteMany({ where: { userId, status: "PENDING" } });
  if (count === 0) throw new CampError("There is no waiting request to withdraw. Reload the page.");
}

export async function listCampRequests(settings: CampSettings): Promise<CampRequestRow[]> {
  const rows = await prisma.campRegistration.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { ...memberSelect, username: true, cfRating: true, image: true, cfAvatar: true } },
      reviewedBy: { select: { name: true } },
    },
  });
  const solved = await countSolved(rows.filter((row) => row.status !== "ACCEPTED").map((row) => row.userId));
  return rows.map(({ user, ...row }) => ({
    id: row.id,
    status: row.status,
    username: user.username,
    name: user.name,
    handle: user.cfHandle,
    handleVerified: user.isVerified && !!user.cfHandle,
    avatar: user.image || user.cfAvatar || null,
    rating: user.cfRating,
    group: user.squad?.name ?? null,
    campLevel: user.squad?.campLevel ?? null,
    university: row.university,
    studyYear: row.studyYear,
    whatsapp: row.whatsapp,
    level: row.level,
    level2:
      row.status === "ACCEPTED"
        ? null
        : checkLevel2(deriveSquadLevel(user.squad?.name), solved.get(row.userId)!, settings.level2),
    rejectReason: row.rejectReason,
    sentAt: row.createdAt.toISOString(),
    reviewedBy: row.reviewedBy?.name ?? null,
  }));
}

/** Whoever trains here and is not in a camp group, however they would get into one. */
const outsideCamp = {
  AND: [traineeWhere(), { OR: [{ squadId: null }, { squad: { campLevel: null } }] }],
} satisfies Prisma.UserWhereInput;

export async function listNotRegistered(): Promise<CampMissingRow[]> {
  const users = await prisma.user.findMany({
    where: { ...outsideCamp, campRegistration: null },
    orderBy: { name: "asc" },
    select: { ...memberSelect, username: true },
  });
  return users.map((user) => ({
    username: user.username,
    name: user.name,
    handle: user.cfHandle,
    handleVerified: user.isVerified && !!user.cfHandle,
    group: user.squad?.name ?? null,
  }));
}

/** The reminder this member's bell shows now, if they still have to send a request. */
export async function dueCampReminder(
  userId: string,
  settings: CampSettings | null,
  now: Date = new Date()
): Promise<CampReminder | null> {
  if (!isCampOpen(settings, now)) return null;
  const user = await prisma.user.findFirst({
    where: { ...outsideCamp, id: userId },
    select: { campRegistration: { select: { status: true } } },
  });
  return user && campReminder(settings, user.campRegistration?.status ?? null, now);
}

/** The camp's group of a level. A group staff already made under its name is taken as it is. */
async function campSquad(tx: Prisma.TransactionClient, level: AuthorableLevel) {
  const existing = await tx.squad.findUnique({ where: { campLevel: level }, select: { id: true } });
  if (existing) return existing;
  const name = `Lvl ${level} ${COMMUNITY.season.name}`;
  return tx.squad.upsert({
    where: { name },
    create: { name, campLevel: level },
    update: { campLevel: level },
    select: { id: true },
  });
}

/**
 * Accepts these requests at one level and moves their members at once. Returns how many were
 * accepted: one that was answered meanwhile, or lost its verified handle, stays as it is.
 */
export async function acceptCampRequests(ids: string[], level: AuthorableLevel, reviewerId: string): Promise<number> {
  return prisma.$transaction(
    async (tx) => {
      const squad = await campSquad(tx, level);
      const rows = await tx.campRegistration.findMany({
        where: { id: { in: ids }, status: "PENDING", user: { isVerified: true, cfHandle: { not: null } } },
        select: { id: true, userId: true, user: { select: { squadId: true, squad: { select: { name: true } } } } },
      });

      // Most come from the same few groups, so each group they leave is one write.
      const leaving = new Map<string | null, typeof rows>();
      for (const row of rows) leaving.set(row.user.squadId, [...(leaving.get(row.user.squadId) ?? []), row]);

      let accepted = 0;
      for (const [previousSquadId, group] of leaving) {
        const answer = {
          status: "ACCEPTED" as const,
          rejectReason: null,
          reviewedAt: new Date(),
          reviewedById: reviewerId,
          previousSquadId,
          previousLevel: deriveSquadLevel(group[0].user.squad?.name),
        };
        const { count } = await tx.campRegistration.updateMany({
          where: { id: { in: group.map((row) => row.id) }, status: "PENDING" },
          data: answer,
        });
        // Another reviewer got to one of them first: undo everything rather than guess which.
        if (count !== group.length) throw new CampError("Somebody else just answered one of these. Reload the list.");
        await tx.user.updateMany({
          where: { id: { in: group.map((row) => row.userId) } },
          data: { squadId: squad.id },
        });
        accepted += count;
      }
      return accepted;
    },
    { timeout: 20_000, maxWait: 10_000 }
  );
}

export async function rejectCampRequest(id: string, reason: string, reviewerId: string): Promise<void> {
  const { count } = await prisma.campRegistration.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "REJECTED", rejectReason: reason, reviewedAt: new Date(), reviewedById: reviewerId },
  });
  if (count === 0) throw new CampError("This request was already answered. Reload the list.");
}

/** Takes an answer back: the request waits again, and an accepted member returns to the old group. */
export async function reopenCampRequest(id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const row = await tx.campRegistration.findUnique({
      where: { id },
      select: { userId: true, status: true, previousSquadId: true },
    });
    if (!row || row.status === "PENDING") throw new CampError("This request is already waiting. Reload the list.");
    const { count } = await tx.campRegistration.updateMany({
      where: { id, status: row.status },
      data: {
        status: "PENDING",
        rejectReason: null,
        reviewedAt: null,
        reviewedById: null,
        previousSquadId: null,
        previousLevel: null,
      },
    });
    if (count === 0) throw new CampError("Somebody else just changed this request. Reload the list.");
    if (row.status === "ACCEPTED") {
      // Only out of a camp group: staff may have moved them somewhere else since.
      await tx.user.updateMany({
        where: { id: row.userId, squad: { campLevel: { not: null } } },
        data: { squadId: row.previousSquadId },
      });
    }
  });
}

/** After the camp nobody needs the numbers any more. */
export async function forgetCampNumbers(): Promise<number> {
  const { count } = await prisma.campRegistration.updateMany({
    where: { whatsapp: { not: null } },
    data: { whatsapp: null },
  });
  return count;
}
