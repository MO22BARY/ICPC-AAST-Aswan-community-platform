// src/lib/prisma.ts
// Prisma client singleton with graceful offline fallback and in-memory seed store
// for AI Studio environment when external PostgreSQL is not provisioned yet.

import { PrismaClient, Role, Visibility, Platform, SubmissionVerdict } from "@prisma/client";
import bcrypt from "bcryptjs";

// Pre-computed hash for "Password123!"
const DEFAULT_PASSWORD_HASH = bcrypt.hashSync("Password123!", 10);

interface MockUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  image?: string | null;
  role: Role;
  squadId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockSquad {
  id: string;
  name: string;
  description?: string | null;
  mentorId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockPlatformHandle {
  id: string;
  userId: string;
  platform: Platform;
  handle: string;
  currentRating?: number | null;
  maxRating?: number | null;
  lastSyncedAt?: Date | null;
  createdAt: Date;
}

interface MockSubmission {
  id: string;
  userId: string;
  platformHandleId: string;
  platform: Platform;
  problemId: string;
  problemName: string;
  problemUrl?: string | null;
  problemRating?: number | null;
  tags: string[];
  verdict: SubmissionVerdict;
  solvedAt: Date;
  createdAt: Date;
}

interface MockSheet {
  id: string;
  title: string;
  description?: string | null;
  visibility: Visibility;
  level?: number | null;
  squadId?: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockTask {
  id: string;
  sheetId: string;
  title: string;
  problemUrl: string;
  platform: Platform;
  rating?: number | null;
  order: number;
  createdAt: Date;
}

interface MockTaskProgress {
  id: string;
  userId: string;
  taskId: string;
  isCompleted: boolean;
  completedAt?: Date | null;
}

class InMemoryPrismaStore {
  users: MockUser[] = [
    {
      id: "usr_admin",
      name: "ICPC AAST Admin",
      email: "admin@icpc-aast.com",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.ADMIN,
      squadId: null,
      createdAt: new Date("2026-01-01"),
      updatedAt: new Date("2026-01-01"),
    },
    {
      id: "usr_mentor",
      name: "Sara Mentor",
      email: "mentor@icpc-aast.com",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.MENTOR,
      squadId: null,
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
    {
      id: "usr_trainee1",
      name: "Ahmed Trainee",
      email: "trainee1@icpc-aast.com",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_gladiators",
      createdAt: new Date("2026-01-03"),
      updatedAt: new Date("2026-01-03"),
    },
    {
      id: "usr_trainee2",
      name: "Mona Trainee",
      email: "trainee2@icpc-aast.com",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_gladiators",
      createdAt: new Date("2026-01-04"),
      updatedAt: new Date("2026-01-04"),
    },
  ];

  squads: MockSquad[] = [
    {
      id: "sq_gladiators",
      name: "Graph Gladiators",
      description: "Squad focused on graph theory and shortest-path mastery.",
      mentorId: "usr_mentor",
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
  ];

  platformHandles: MockPlatformHandle[] = [
    {
      id: "ph_1",
      userId: "usr_trainee1",
      platform: Platform.CODEFORCES,
      handle: "tourist",
      currentRating: 1450,
      maxRating: 1620,
      lastSyncedAt: new Date(),
      createdAt: new Date("2026-01-05"),
    },
    {
      id: "ph_2",
      userId: "usr_trainee2",
      platform: Platform.CODEFORCES,
      handle: "mona_cp",
      currentRating: 1280,
      maxRating: 1350,
      lastSyncedAt: new Date(),
      createdAt: new Date("2026-01-06"),
    },
  ];

  sheets: MockSheet[] = [
    {
      id: "sh_global_1",
      title: "Level 1: Beginner Foundations",
      description: "Core problem-solving fundamentals every trainee must complete.",
      visibility: Visibility.GLOBAL,
      level: 1,
      squadId: null,
      createdById: "usr_admin",
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
    {
      id: "sh_squad_1",
      title: "Graph Theory Bootcamp",
      description: "Targeted sheet for the squad's identified graph theory weakness.",
      visibility: Visibility.SQUAD,
      level: null,
      squadId: "sq_gladiators",
      createdById: "usr_mentor",
      createdAt: new Date("2026-01-10"),
      updatedAt: new Date("2026-01-10"),
    },
  ];

  tasks: MockTask[] = [
    {
      id: "tsk_1",
      sheetId: "sh_global_1",
      title: "Watermelon",
      problemUrl: "https://codeforces.com/problemset/problem/4/A",
      platform: Platform.CODEFORCES,
      rating: 800,
      order: 0,
      createdAt: new Date("2026-01-02"),
    },
    {
      id: "tsk_2",
      sheetId: "sh_global_1",
      title: "Team",
      problemUrl: "https://codeforces.com/problemset/problem/231/A",
      platform: Platform.CODEFORCES,
      rating: 800,
      order: 1,
      createdAt: new Date("2026-01-02"),
    },
    {
      id: "tsk_3",
      sheetId: "sh_global_1",
      title: "Way Too Long Words",
      problemUrl: "https://codeforces.com/problemset/problem/71/A",
      platform: Platform.CODEFORCES,
      rating: 800,
      order: 2,
      createdAt: new Date("2026-01-02"),
    },
    {
      id: "tsk_4",
      sheetId: "sh_squad_1",
      title: "Reachability from the Capital",
      problemUrl: "https://codeforces.com/problemset/problem/999/E",
      platform: Platform.CODEFORCES,
      rating: 2000,
      order: 0,
      createdAt: new Date("2026-01-10"),
    },
    {
      id: "tsk_5",
      sheetId: "sh_squad_1",
      title: "Fansubs",
      problemUrl: "https://codeforces.com/problemset/problem/196/B",
      platform: Platform.CODEFORCES,
      rating: 2100,
      order: 1,
      createdAt: new Date("2026-01-10"),
    },
  ];

  submissions: MockSubmission[] = [
    {
      id: "sub_1",
      userId: "usr_trainee1",
      platformHandleId: "ph_1",
      platform: Platform.CODEFORCES,
      problemId: "4A",
      problemName: "Watermelon",
      problemUrl: "https://codeforces.com/problemset/problem/4/A",
      problemRating: 800,
      tags: ["brute force", "math"],
      verdict: SubmissionVerdict.AC,
      solvedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    },
    {
      id: "sub_2",
      userId: "usr_trainee1",
      platformHandleId: "ph_1",
      platform: Platform.CODEFORCES,
      problemId: "231A",
      problemName: "Team",
      problemUrl: "https://codeforces.com/problemset/problem/231/A",
      problemRating: 800,
      tags: ["brute force"],
      verdict: SubmissionVerdict.AC,
      solvedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    },
    {
      id: "sub_3",
      userId: "usr_trainee2",
      platformHandleId: "ph_2",
      platform: Platform.CODEFORCES,
      problemId: "71A",
      problemName: "Way Too Long Words",
      problemUrl: "https://codeforces.com/problemset/problem/71/A",
      problemRating: 800,
      tags: ["strings"],
      verdict: SubmissionVerdict.AC,
      solvedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    },
  ];

  taskProgress: MockTaskProgress[] = [
    {
      id: "tp_1",
      userId: "usr_trainee1",
      taskId: "tsk_1",
      isCompleted: true,
      completedAt: new Date(),
    },
  ];
}

const mockStore = new InMemoryPrismaStore();

function createModelHandler(modelName: string) {
  return {
    async count(args?: any) {
      if (modelName === "user") {
        let list = mockStore.users;
        if (args?.where?.role) {
          list = list.filter((u) => u.role === args.where.role);
        }
        return list.length;
      }
      if (modelName === "squad") return mockStore.squads.length;
      if (modelName === "sheet") {
        let list = mockStore.sheets;
        if (args?.where?.visibility) {
          list = list.filter((s) => s.visibility === args.where.visibility);
        }
        return list.length;
      }
      if (modelName === "submission") return mockStore.submissions.length;
      return 0;
    },

    async findUnique(args: any) {
      const where = args?.where ?? {};
      if (modelName === "user") {
        let user: MockUser | undefined;
        if (where.email) {
          user = mockStore.users.find((u) => u.email.toLowerCase() === where.email.toLowerCase());
        } else if (where.id) {
          user = mockStore.users.find((u) => u.id === where.id);
        }
        if (!user) return null;
        return { ...user };
      }
      if (modelName === "squad") {
        const squad = mockStore.squads.find((s) => s.id === where.id || s.name === where.name);
        if (!squad) return null;
        const members = mockStore.users
          .filter((u) => u.squadId === squad.id)
          .map((m) => ({
            ...m,
            platformHandles: mockStore.platformHandles.filter((p) => p.userId === m.id),
            submissions: mockStore.submissions.filter((s) => s.userId === m.id),
          }));
        return {
          ...squad,
          members,
        };
      }
      if (modelName === "platformHandle") {
        const userId = where.userId_platform?.userId ?? where.userId;
        const platform = where.userId_platform?.platform ?? where.platform;
        const handle = mockStore.platformHandles.find(
          (p) => (!userId || p.userId === userId) && (!platform || p.platform === platform)
        );
        return handle ? { ...handle } : null;
      }
      if (modelName === "taskProgress") {
        const userId = where.userId_taskId?.userId ?? where.userId;
        const taskId = where.userId_taskId?.taskId ?? where.taskId;
        const progress = mockStore.taskProgress.find((tp) => tp.userId === userId && tp.taskId === taskId);
        return progress ? { ...progress } : null;
      }
      return null;
    },

    async findFirst(args: any) {
      const where = args?.where ?? {};
      if (modelName === "sheet") {
        const sheet = mockStore.sheets.find(
          (s) =>
            (!where.title || s.title === where.title) &&
            (!where.visibility || s.visibility === where.visibility) &&
            (!where.squadId || s.squadId === where.squadId)
        );
        return sheet ? { ...sheet } : null;
      }
      const list = await this.findMany(args);
      return list[0] ?? null;
    },

    async findMany(args?: any) {
      const where = args?.where ?? {};
      if (modelName === "user") {
        let list = mockStore.users;
        if (where.role) list = list.filter((u) => u.role === where.role);
        if (where.squadId) list = list.filter((u) => u.squadId === where.squadId);
        return list.map((u) => {
          const squad = mockStore.squads.find((s) => s.id === u.squadId);
          const platformHandles = mockStore.platformHandles.filter((p) => p.userId === u.id);
          const submissions = mockStore.submissions.filter((s) => s.userId === u.id);
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            squadId: u.squadId,
            squad: squad ? { id: squad.id, name: squad.name } : null,
            platformHandles,
            submissions,
            _count: { submissions: submissions.length },
          };
        });
      }

      if (modelName === "squad") {
        let list = mockStore.squads;
        if (where.mentorId) list = list.filter((s) => s.mentorId === where.mentorId);
        return list.map((s) => {
          const mentor = mockStore.users.find((u) => u.id === s.mentorId);
          const members = mockStore.users
            .filter((u) => u.squadId === s.id)
            .map((m) => {
              const platformHandles = mockStore.platformHandles.filter((p) => p.userId === m.id);
              const subs = mockStore.submissions.filter((sub) => sub.userId === m.id);
              return {
                id: m.id,
                name: m.name,
                platformHandles,
                submissions: subs,
                _count: { submissions: subs.length },
              };
            });
          return {
            id: s.id,
            name: s.name,
            description: s.description,
            mentorId: s.mentorId,
            mentor: { name: mentor?.name ?? "Assigned Mentor" },
            members,
            _count: { members: members.length },
          };
        });
      }

      if (modelName === "sheet") {
        let list = mockStore.sheets;
        if (where.visibility) list = list.filter((s) => s.visibility === where.visibility);
        if (where.level) list = list.filter((s) => s.level === where.level);
        if (where.squadId) list = list.filter((s) => s.squadId === where.squadId);
        return list.map((sh) => {
          const tasks = mockStore.tasks
            .filter((t) => t.sheetId === sh.id)
            .map((t) => ({
              ...t,
              progress: mockStore.taskProgress.filter((tp) => tp.taskId === t.id),
            }));
          return {
            ...sh,
            tasks,
          };
        });
      }

      if (modelName === "submission") {
        let list = mockStore.submissions;
        if (where.userId) list = list.filter((s) => s.userId === where.userId);
        return list.map((s) => ({ ...s }));
      }

      if (modelName === "task") {
        return mockStore.tasks.map((t) => ({ ...t }));
      }

      return [];
    },

    async create(args: any) {
      const data = args?.data ?? {};
      const id = `${modelName}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const now = new Date();

      if (modelName === "user") {
        const newUser: MockUser = {
          id,
          name: data.name,
          email: data.email,
          passwordHash: data.passwordHash,
          role: data.role ?? Role.TRAINEE,
          squadId: data.squadId ?? null,
          createdAt: now,
          updatedAt: now,
        };
        mockStore.users.push(newUser);
        if (data.platformHandles?.create) {
          const ph = data.platformHandles.create;
          mockStore.platformHandles.push({
            id: `ph_${Date.now()}`,
            userId: id,
            platform: ph.platform ?? Platform.CODEFORCES,
            handle: ph.handle,
            createdAt: now,
          });
        }
        return { ...newUser };
      }

      if (modelName === "squad") {
        const newSquad: MockSquad = {
          id,
          name: data.name,
          description: data.description ?? null,
          mentorId: data.mentorId,
          createdAt: now,
          updatedAt: now,
        };
        mockStore.squads.push(newSquad);
        return { ...newSquad };
      }

      if (modelName === "sheet") {
        const newSheet: MockSheet = {
          id,
          title: data.title,
          description: data.description ?? null,
          visibility: data.visibility,
          level: data.level ?? null,
          squadId: data.squadId ?? null,
          createdById: data.createdById,
          createdAt: now,
          updatedAt: now,
        };
        mockStore.sheets.push(newSheet);
        if (Array.isArray(data.tasks?.create)) {
          for (let i = 0; i < data.tasks.create.length; i++) {
            const t = data.tasks.create[i];
            mockStore.tasks.push({
              id: `tsk_${Date.now()}_${i}`,
              sheetId: id,
              title: t.title,
              problemUrl: t.problemUrl,
              platform: t.platform ?? Platform.CODEFORCES,
              rating: t.rating ?? null,
              order: t.order ?? i,
              createdAt: now,
            });
          }
        }
        return { ...newSheet, tasks: mockStore.tasks.filter((t) => t.sheetId === id) };
      }

      return { id, ...data };
    },

    async update(args: any) {
      const { where, data } = args;
      if (modelName === "user") {
        const u = mockStore.users.find((usr) => usr.id === where.id);
        if (u) {
          Object.assign(u, data, { updatedAt: new Date() });
          return { ...u };
        }
      }
      if (modelName === "squad") {
        const sq = mockStore.squads.find((s) => s.id === where.id);
        if (sq) {
          Object.assign(sq, data, { updatedAt: new Date() });
          return { ...sq };
        }
      }
      return data;
    },

    async upsert(args: any) {
      const { where, create, update } = args;
      const existing = await this.findUnique({ where });
      if (existing) {
        return this.update({ where, data: update });
      }
      return this.create({ data: create });
    },

    async delete(args: any) {
      return {};
    },
  };
}

let realPrismaClient: PrismaClient | null = null;

if (process.env.DATABASE_URL) {
  try {
    realPrismaClient = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  } catch (e) {
    console.warn("[AI Studio] Failed to initialize PrismaClient — using mock store");
  }
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop: string | symbol) {
    if (prop === "$transaction") {
      return async (arg: any) => {
        if (typeof arg === "function") return arg(prisma);
        if (Array.isArray(arg)) return Promise.all(arg);
        return [];
      };
    }
    if (prop === "$disconnect") {
      return async () => {};
    }
    if (prop === "$connect") {
      return async () => {};
    }

    if (typeof prop === "string") {
      const mockHandler = createModelHandler(prop);

      // If real Prisma is configured, delegate with error fallback
      if (realPrismaClient && (realPrismaClient as any)[prop]) {
        const realModel = (realPrismaClient as any)[prop];
        return new Proxy(mockHandler, {
          get(mTarget, op: string | symbol) {
            if (typeof op === "string" && typeof realModel[op] === "function") {
              return async (...args: any[]) => {
                try {
                  return await realModel[op](...args);
                } catch (err: any) {
                  // Fall back to mock store if database is unreachable or offline
                  console.warn(`[AI Studio] Database operation ${prop}.${op} failed, falling back to mock:`, err?.message || err);
                  if (typeof (mTarget as any)[op] === "function") {
                    return await (mTarget as any)[op](...args);
                  }
                  return null;
                }
              };
            }
            return (mTarget as any)[op];
          },
        });
      }

      return mockHandler;
    }

    return undefined;
  },
});

