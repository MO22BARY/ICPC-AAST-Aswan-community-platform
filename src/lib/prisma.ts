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
      name: "Eng. Ahmed Maher",
      email: "mentor@icpc-aast.com",
      passwordHash: DEFAULT_PASSWORD_HASH,
      role: Role.MENTOR,
      squadId: null,
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
    {
      id: "usr_mentor2",
      name: "Eng. Sarah Nabil",
      email: "sarah.mentor@icpc-aast.com",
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
      mentorId: "usr_mentor",
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
    {
      id: "sq_accelerated",
      name: "Level 0.5 (Accelerated)",
      description: "STL sets, maps, frequency arrays, and number theory. Room 102 (Lab B)",
      mentorId: "usr_mentor",
      createdAt: new Date("2026-01-02"),
      updatedAt: new Date("2026-01-02"),
    },
    {
      id: "sq_intermediate",
      name: "Intermediate (Level 1)",
      description: "Binary search on answer, two pointers, and BFS/DFS. Room 201 (Lab C)",
      mentorId: "usr_mentor2",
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
          const query = where.email.toLowerCase().trim();
          user = mockStore.users.find((u) => u.email.toLowerCase() === query);
          if (!user) {
            // Check username prefix e.g. "admin", "mentor", "trainee1"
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
      if (modelName === "task") {
        const task = mockStore.tasks.find((t) => t.id === where.id);
        if (!task) return null;
        const sheet = mockStore.sheets.find((s) => s.id === task.sheetId);
        const squad = sheet?.squadId ? mockStore.squads.find((sq) => sq.id === sheet.squadId) : null;
        return {
          ...task,
          sheet: sheet
            ? {
                ...sheet,
                squad: squad ? { mentorId: squad.mentorId } : null,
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
        if (where.mentorId) list = list.filter((s) => s.mentorId === where.mentorId);
        if (where.id && where.id !== "__none__") list = list.filter((s) => s.id === where.id);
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
        if (where.userId) list = list.filter((p) => p.userId === where.userId);
        if (where.platform) list = list.filter((p) => p.platform === where.platform);
        return list.map((p) => ({ ...p }));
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
      if (modelName === "platformHandle") {
        const ph = mockStore.platformHandles.find(
          (p) =>
            p.id === where.id ||
            (where.userId_platform &&
              p.userId === where.userId_platform.userId &&
              p.platform === where.userId_platform.platform)
        );
        if (ph) {
          Object.assign(ph, data);
          return { ...ph };
        }
      }
      if (modelName === "taskProgress") {
        const userId = where.userId_taskId?.userId ?? where.userId;
        const taskId = where.userId_taskId?.taskId ?? where.taskId;
        const tp = mockStore.taskProgress.find((p) => p.userId === userId && p.taskId === taskId);
        if (tp) {
          Object.assign(tp, data);
          return { ...tp };
        }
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
          Object.assign(ph, update);
          return { ...ph };
        }
        const newPh: MockPlatformHandle = {
          id: `ph_${Date.now()}`,
          userId: create.userId ?? userId,
          platform: create.platform ?? platform ?? Platform.CODEFORCES,
          handle: create.handle,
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

let realPrismaClient: PrismaClient | null = null;
let dbConnectionFailed = false;

if (process.env.DATABASE_URL) {
  try {
    realPrismaClient = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  } catch (e) {
    dbConnectionFailed = true;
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
                if (dbConnectionFailed) {
                  if (typeof (mTarget as any)[op] === "function") {
                    return await (mTarget as any)[op](...args);
                  }
                  return null;
                }
                try {
                  return await realModel[op](...args);
                } catch (err: any) {
                  // If database is unreachable, flag it so subsequent operations are instant
                  if (
                    err?.message?.includes("Can't reach database server") ||
                    err?.code === "P1001" ||
                    err?.code === "P1000"
                  ) {
                    dbConnectionFailed = true;
                  }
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

