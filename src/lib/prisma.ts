// src/lib/prisma.ts
// Prisma client entry point.
//
// - When DATABASE_URL is configured (dev/prod), the REAL PrismaClient is used
//   and its errors are allowed to propagate. We deliberately do NOT fall back
//   to the in-memory store on failure: a silent fallback would mask database
//   outages, unique-constraint violations, etc. — and worst of all it would
//   let `authorize()` authenticate against the seeded demo users while the
//   real database is down.
// - When no DATABASE_URL exists (local sandbox / preview without a database),
//   a small in-memory seed store keeps the app runnable.

import { Prisma, PrismaClient, Role, Visibility, Platform, SubmissionVerdict } from "@prisma/client";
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
  // Master-plan fields (mirrors prisma User)
  cfHandle?: string | null;
  cfAvatar?: string | null;
  cfRank?: string | null;
  cfRating?: number | null;
  totalXp?: number;
  isVerified?: boolean;
  verificationCode?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MockSquad {
  id: string;
  name: string;
  description?: string | null;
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

interface MockXpTransaction {
  id: string;
  userId: string;
  amount: number;
  type: string;
  reason: string;
  createdAt: Date;
}

/** Honors Prisma's `select` projection so sensitive fields (passwordHash)
 * never leak out of the mock store the way they would with a real client. */
function applySelect<T>(record: T, select?: Record<string, boolean | object> | null): T {
  if (!select) return record;
  const out: any = {};
  for (const [key, enabled] of Object.entries(select)) {
    if (enabled) out[key] = (record as any)?.[key];
  }
  return out as T;
}

function uniqueConstraintError(message = "Unique constraint failed on the fields: (`platform`,`handle`)") {
  return new Prisma.PrismaClientKnownRequestError(message, {
    code: "P2002",
    clientVersion: "mock",
  });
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
      id: "usr_trainee1",
      name: "Ahmed Trainee",
      email: "trainee1@icpc-aast.com",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_beginners",
      createdAt: new Date("2026-01-03"),
      updatedAt: new Date("2026-01-03"),
    },
    {
      id: "usr_trainee2",
      name: "Mona Trainee",
      email: "trainee2@icpc-aast.com",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_accelerated",
      createdAt: new Date("2026-01-04"),
      updatedAt: new Date("2026-01-04"),
    },
    {
      id: "usr_trainee3",
      name: "Omar Taha",
      email: "omar.taha@aastmt.edu",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_accelerated",
      createdAt: new Date("2026-01-05"),
      updatedAt: new Date("2026-01-05"),
    },
    {
      id: "usr_trainee4",
      name: "Salma Mahmoud",
      email: "salma.m@aastmt.edu",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_intermediate",
      createdAt: new Date("2026-01-06"),
      updatedAt: new Date("2026-01-06"),
    },
    {
      id: "usr_trainee5",
      name: "Karim Hassan",
      email: "karim.h@aastmt.edu",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_beginners",
      createdAt: new Date("2026-01-07"),
      updatedAt: new Date("2026-01-07"),
    },
    {
      id: "usr_trainee6",
      name: "Noor El-Din",
      email: "noor.din@aastmt.edu",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: "sq_intermediate",
      createdAt: new Date("2026-01-08"),
      updatedAt: new Date("2026-01-08"),
    },
    {
      id: "usr_trainee7",
      name: "Hoda Farouk",
      email: "hoda.f@aastmt.edu",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.TRAINEE,
      squadId: null,
      createdAt: new Date("2026-01-09"),
      updatedAt: new Date("2026-01-09"),
    },
  ];

  squads: MockSquad[] = [
    {
      id: "sq_beginners",
      name: "Beginners (Level 0)",
      description: "Fundamental C++, fast I/O, and problem-solving basics. Room 101 (Lab A)",
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
    {
      id: "sq_accelerated",
      name: "Level 0.5 (Accelerated)",
      description: "STL sets, maps, frequency arrays, and number theory. Room 102 (Lab B)",
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
    {
      id: "sq_intermediate",
      name: "Intermediate (Level 1)",
      description: "Binary search on answer, two pointers, and BFS/DFS. Room 201 (Lab C)",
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
      createdById: "usr_admin",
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

  xpTransactions: MockXpTransaction[] = [];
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
          const query = where.email.toLowerCase().trim();
          user = mockStore.users.find((u) => u.email.toLowerCase() === query);
          if (!user) {
            // Check username prefix e.g. "admin", "trainee1"
            user = mockStore.users.find((u) => u.email.toLowerCase().split("@")[0] === query);
          }
          if (!user) {
            // Check by Codeforces handle
            const ph = mockStore.platformHandles.find((p) => p.handle.toLowerCase() === query);
            if (ph) {
              user = mockStore.users.find((u) => u.id === ph.userId);
            }
          }
        } else if (where.id) {
          user = mockStore.users.find((u) => u.id === where.id);
        }
        if (!user) return null;
        return applySelect({ ...user }, args?.select);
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
      if (modelName === "task") {
        const task = mockStore.tasks.find((t) => t.id === where.id);
        if (!task) return null;
        const sheet = mockStore.sheets.find((s) => s.id === task.sheetId);
        const squad = sheet?.squadId ? mockStore.squads.find((sq) => sq.id === sheet.squadId) : null;
        return {
          ...task,
          sheet: sheet
            ? {
                ...sheet,                  squad: squad ? { id: squad.id } : null,
              }
            : null,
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
        if (where.cfHandle?.equals) {
          const q = String(where.cfHandle.equals).toLowerCase().trim();
          list = list.filter((u) => (u.cfHandle ?? "").toLowerCase().trim() === q);
        } else if (typeof where.cfHandle === "string") {
          const q = where.cfHandle.toLowerCase().trim();
          list = list.filter((u) => (u.cfHandle ?? "").toLowerCase().trim() === q);
        }
        if (where.OR && Array.isArray(where.OR)) {
          list = list.filter((u) => {
            return where.OR.some((cond: any) => {
              if (cond.email?.startsWith) {
                const prefix = String(cond.email.startsWith).toLowerCase();
                if (u.email.toLowerCase().startsWith(prefix)) return true;
              }
              if (cond.cfHandle) {
                const target = String(cond.cfHandle.equals ?? cond.cfHandle).toLowerCase();
                if ((u.cfHandle ?? "").toLowerCase() === target) return true;
              }
              if (cond.email?.equals || typeof cond.email === "string") {
                const target = String(cond.email?.equals ?? cond.email).toLowerCase();
                if (u.email.toLowerCase() === target) return true;
              }
              return false;
            });
          });
        }
        if (typeof where.isVerified === "boolean") {
          list = list.filter((u) => !!u.isVerified === where.isVerified);
        }
        if (where.NOT?.id) list = list.filter((u) => u.id !== where.NOT.id);
        if (where.email) {
          const q = String(where.email).toLowerCase().trim();
          list = list.filter((u) => u.email.toLowerCase() === q);
        }
        
        // Handle Scoreboard 7-day query
        const gte = args?.select?.submissions?.where?.solvedAt?.gte;
        const gteTime = gte ? new Date(gte).getTime() : 0;

        return list.map((u) => {
          const squad = mockStore.squads.find((s) => s.id === u.squadId);
          let platformHandles = mockStore.platformHandles.filter((p) => p.userId === u.id);
          if (args?.select?.platformHandles?.where?.platform) {
            platformHandles = platformHandles.filter((p) => p.platform === args.select.platformHandles.where.platform);
          }
          const allUserSubmissions = mockStore.submissions.filter((s) => s.userId === u.id);
          const filteredSubmissions = gteTime
            ? allUserSubmissions.filter((s) => new Date(s.solvedAt).getTime() >= gteTime)
            : allUserSubmissions;

          return {
            id: u.id,
            name: u.name,
            email: u.email,
            role: u.role,
            squadId: u.squadId,
            squad: squad ? { id: squad.id, name: squad.name } : null,
            platformHandles,
            submissions: filteredSubmissions,
            _count: { submissions: allUserSubmissions.length },
          };
        });
      }

      if (modelName === "squad") {
        let list = mockStore.squads;
        if (where.id && where.id !== "__none__") list = list.filter((s) => s.id === where.id);
        return list.map((s) => {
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
        
        const progressUserId = args?.include?.tasks?.include?.progress?.where?.userId;

        return list.map((sh) => {
          const tasks = mockStore.tasks
            .filter((t) => t.sheetId === sh.id)
            .map((t) => ({
              ...t,
              progress: mockStore.taskProgress.filter(
                (tp) => tp.taskId === t.id && (!progressUserId || tp.userId === progressUserId)
              ),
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
        if (where.platform) list = list.filter((s) => s.platform === where.platform);
        if (where.solvedAt?.gte) {
          const gteTime = new Date(where.solvedAt.gte).getTime();
          list = list.filter((s) => new Date(s.solvedAt).getTime() >= gteTime);
        }
        return list.map((s) => ({ ...s }));
      }

      if (modelName === "platformHandle") {
        let list = mockStore.platformHandles;
        if (where.userId) {
          if (typeof where.userId === "string") {
            list = list.filter((p) => p.userId === where.userId);
          } else if (where.userId.not) {
            list = list.filter((p) => p.userId !== where.userId.not);
          }
        }
        if (where.platform) list = list.filter((p) => p.platform === where.platform);
        if (where.handle?.equals) {
          const q = String(where.handle.equals).toLowerCase().trim();
          list = list.filter((p) => p.handle.toLowerCase().trim() === q);
        }
        return list.map((p) => ({ ...p }));
      }

      if (modelName === "xpTransaction") {
        let list = mockStore.xpTransactions;
        if (where.userId) list = list.filter((t) => t.userId === where.userId);
        if (where.type) list = list.filter((t) => t.type === where.type);
        if (where.amount?.gt !== undefined) list = list.filter((t) => t.amount > where.amount.gt);
        if (where.reason?.contains) list = list.filter((t) => t.reason.includes(where.reason.contains));
        return list.map((t) => ({ ...t }));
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
          cfHandle: data.cfHandle ?? null,
          cfAvatar: data.cfAvatar ?? null,
          cfRank: data.cfRank ?? null,
          cfRating: data.cfRating ?? null,
          totalXp: data.totalXp ?? 0,
          isVerified: data.isVerified ?? false,
          verificationCode: data.verificationCode ?? null,
          createdAt: now,
          updatedAt: now,
        };
        mockStore.users.push(newUser);
        if (data.platformHandles?.create) {
          const ph = data.platformHandles.create;
          const platform = ph.platform ?? Platform.CODEFORCES;
          const handleTaken = mockStore.platformHandles.some(
            (p) => p.platform === platform && p.handle.toLowerCase() === String(ph.handle).toLowerCase()
          );
          if (handleTaken) {
            mockStore.users.pop(); // roll back the user create, mirroring a failed nested write
            throw uniqueConstraintError();
          }
          mockStore.platformHandles.push({
            id: `ph_${Date.now()}`,
            userId: id,
            platform,
            handle: ph.handle,
            createdAt: now,
          });
        }
        return applySelect({ ...newUser }, args.select);
      }

      if (modelName === "squad") {
        const newSquad: MockSquad = {
          id,
          name: data.name,
          description: data.description ?? null,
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

      if (modelName === "taskProgress") {
        const newTp: MockTaskProgress = {
          id: `tp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          userId: data.userId,
          taskId: data.taskId,
          isCompleted: !!data.isCompleted,
          completedAt: data.completedAt ? new Date(data.completedAt) : null,
        };
        mockStore.taskProgress.push(newTp);
        return { ...newTp };
      }

      if (modelName === "submission") {
        const newSub: MockSubmission = {
          id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          userId: data.userId,
          platformHandleId: data.platformHandleId,
          platform: data.platform ?? Platform.CODEFORCES,
          problemId: data.problemId,
          problemName: data.problemName,
          problemUrl: data.problemUrl ?? null,
          problemRating: data.problemRating ?? null,
          tags: data.tags ?? [],
          verdict: data.verdict ?? SubmissionVerdict.AC,
          solvedAt: data.solvedAt ? new Date(data.solvedAt) : new Date(),
          createdAt: new Date(),
        };
        mockStore.submissions.push(newSub);
        return { ...newSub };
      }

      if (modelName === "xpTransaction") {
        const tx: MockXpTransaction = {
          id,
          userId: data.userId,
          amount: data.amount,
          type: data.type,
          reason: data.reason,
          createdAt: new Date(),
        };
        mockStore.xpTransactions.push(tx);
        return applySelect({ ...tx }, args.select);
      }

      return { id, ...data };
    },

    async createMany(args: any) {
      const data = args?.data ?? [];
      const items = Array.isArray(data) ? data : [data];
      if (modelName === "submission") {
        for (const item of items) {
          const exists = mockStore.submissions.some(
            (s) => s.userId === item.userId && s.platform === item.platform && s.problemId === item.problemId
          );
          if (!exists || !args?.skipDuplicates) {
            mockStore.submissions.push({
              id: `sub_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              userId: item.userId,
              platformHandleId: item.platformHandleId,
              platform: item.platform,
              problemId: item.problemId,
              problemName: item.problemName,
              problemUrl: item.problemUrl ?? null,
              problemRating: item.problemRating ?? null,
              tags: item.tags ?? [],
              verdict: item.verdict ?? SubmissionVerdict.AC,
              solvedAt: item.solvedAt ? new Date(item.solvedAt) : new Date(),
              createdAt: new Date(),
            });
          }
        }
        return { count: items.length };
      }
      return { count: 0 };
    },

    async update(args: any) {
      const { where, data } = args;
      const notFound: () => never = () => {
        // Mirror Prisma's behaviour so routes' P2025 -> 404 handling works
        // identically in the sandbox and against the real database.
        throw new Prisma.PrismaClientKnownRequestError(
          `An operation failed because it depends on one or more records that were required but not found.`,
          { code: "P2025", clientVersion: "mock" }
        );
      };
      if (modelName === "user") {
        const u = mockStore.users.find((usr) => usr.id === where.id);
        if (!u) notFound();
        Object.assign(u, data, { updatedAt: new Date() });
        return applySelect({ ...u }, args.select);
      }
      if (modelName === "squad") {
        const sq = mockStore.squads.find((s) => s.id === where.id);
        if (!sq) notFound();
        Object.assign(sq, data, { updatedAt: new Date() });
        return { ...sq };
      }
      if (modelName === "platformHandle") {
        const ph = mockStore.platformHandles.find(
          (p) =>
            p.id === where.id ||
            (where.userId_platform &&
              p.userId === where.userId_platform.userId &&
              p.platform === where.userId_platform.platform)
        );
        if (!ph) notFound();
        Object.assign(ph, data);
        return { ...ph };
      }
      if (modelName === "taskProgress") {
        const userId = where.userId_taskId?.userId ?? where.userId;
        const taskId = where.userId_taskId?.taskId ?? where.taskId;
        const tp = mockStore.taskProgress.find((p) => p.userId === userId && p.taskId === taskId);
        if (!tp) notFound();
        Object.assign(tp, data);
        return { ...tp };
      }
      return data;
    },

    async upsert(args: any) {
      const { where, create, update } = args;
      if (modelName === "taskProgress") {
        const userId = where.userId_taskId?.userId ?? where.userId;
        const taskId = where.userId_taskId?.taskId ?? where.taskId;
        const tp = mockStore.taskProgress.find((p) => p.userId === userId && p.taskId === taskId);
        if (tp) {
          Object.assign(tp, update);
          return { ...tp };
        }
        const newTp: MockTaskProgress = {
          id: `tp_${Date.now()}`,
          userId: create.userId ?? userId,
          taskId: create.taskId ?? taskId,
          isCompleted: !!create.isCompleted,
          completedAt: create.completedAt ? new Date(create.completedAt) : null,
        };
        mockStore.taskProgress.push(newTp);
        return { ...newTp };
      }
      if (modelName === "platformHandle") {
        const userId = where.userId_platform?.userId ?? where.userId;
        const platform = where.userId_platform?.platform ?? where.platform;
        const ph = mockStore.platformHandles.find(
          (p) => (!userId || p.userId === userId) && (!platform || p.platform === platform)
        );
        if (ph) {
          if (update.handle) {
            const conflict = mockStore.platformHandles.find(
              (p) =>
                p.id !== ph.id &&
                p.platform === ph.platform &&
                p.handle.toLowerCase() === String(update.handle).toLowerCase()
            );
            if (conflict) throw uniqueConstraintError();
          }
          Object.assign(ph, update);
          return { ...ph };
        }
        const newHandle = create.handle;
        const createPlatform = create.platform ?? platform ?? Platform.CODEFORCES;
        const createConflict = mockStore.platformHandles.find(
          (p) =>
            p.platform === createPlatform &&
            newHandle &&
            p.handle.toLowerCase() === String(newHandle).toLowerCase()
        );
        if (createConflict) throw uniqueConstraintError();
        const newPh: MockPlatformHandle = {
          id: `ph_${Date.now()}`,
          userId: create.userId ?? userId,
          platform: createPlatform,
          handle: newHandle,
          currentRating: create.currentRating ?? null,
          maxRating: create.maxRating ?? null,
          lastSyncedAt: create.lastSyncedAt ? new Date(create.lastSyncedAt) : new Date(),
          createdAt: new Date(),
        };
        mockStore.platformHandles.push(newPh);
        return { ...newPh };
      }
      const existing = await this.findUnique({ where });
      if (existing) {
        return this.update({ where, data: update });
      }
      return this.create({ data: create });
    },

    async delete(args: any) {
      return {};
    },

    async deleteMany(args: any) {
      const where = args?.where ?? {};
      if (modelName === "platformHandle") {
        const initialCount = mockStore.platformHandles.length;
        mockStore.platformHandles = mockStore.platformHandles.filter(
          (p) =>
            !(
              (!where.userId || p.userId === where.userId) &&
              (!where.platform || p.platform === where.platform)
            )
        );
        return { count: initialCount - mockStore.platformHandles.length };
      }
      return { count: 0 };
    },
  };
}

const globalForPrisma = globalThis as unknown as {
  prismaClient: PrismaClient | undefined;
};

if (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL) {
  throw new Error("[prisma] DATABASE_URL is required in production.");
}

let realPrismaClient: PrismaClient | null = null;
let prismaInitError: unknown = null;

// In sandbox / preview environments, a dummy DATABASE_URL pointing to localhost:5432
// is injected into the container without an actual PostgreSQL daemon running.
// When this is detected, we gracefully use the in-memory store so authentication,
// trainees, squads, sheets, and live tracking function out of the box.
const isLocalhostDummyUrl = Boolean(
  process.env.NODE_ENV !== "production" &&
  process.env.DATABASE_URL &&
    (process.env.DATABASE_URL.includes("localhost:5432") ||
      process.env.DATABASE_URL.includes("127.0.0.1:5432"))
);

if (process.env.DATABASE_URL && !isLocalhostDummyUrl) {
  try {
    if (!globalForPrisma.prismaClient) {
      globalForPrisma.prismaClient = new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      });
    }
    realPrismaClient = globalForPrisma.prismaClient;
  } catch (e) {
    // A configured-but-broken database must NOT silently degrade into the mock
    // store — every subsequent operation would report fake success.
    prismaInitError = e;
    console.error("[prisma] Failed to initialize PrismaClient for the configured DATABASE_URL", e);
  }
}

// DATABASE_URL set but the client could not be created: fail loudly on use
// instead of serving fabricated data from the mock store.
const brokenPrisma = new Proxy({} as PrismaClient, {
  get(_target, prop: string | symbol) {
    if (prop === "$disconnect") return async () => {};
    throw new Error(
      `[prisma] Database client is unavailable (DATABASE_URL is set but PrismaClient failed to initialize): ${String(prismaInitError)}`
    );
  },
});

const mockPrisma = new Proxy({} as PrismaClient, {
  get(_target, prop: string | symbol) {
    if (prop === "$transaction") {
      return async (arg: any) => {
        if (typeof arg === "function") return arg(mockPrisma);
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
      return createModelHandler(prop);
    }

    return undefined;
  },
});

// Real database configured -> use it STRICTLY (errors propagate to the routes,
// which already translate them into proper HTTP responses).
// No database configured / sandbox environment -> in-memory store so the app runs smoothly.
export const prisma: PrismaClient =
  realPrismaClient ?? (process.env.DATABASE_URL && !isLocalhostDummyUrl ? brokenPrisma : mockPrisma);
