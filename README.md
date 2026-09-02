# ICPC AAST Aswan — Competitive Programming Platform

## Project Overview
- **Name**: ICPC AAST Aswan Platform
- **Goal**: Squad-based mentorship platform for competitive programming training, with a dual global/squad task system and automated Codeforces progress tracking.
- **Stack**: Next.js 14 (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Framer Motion + Prisma ORM (PostgreSQL) + NextAuth.js, deployed on Vercel.

## ✅ Completed So Far
- **Prisma schema** (`prisma/schema.prisma`): `User`, `Squad`, `PlatformHandle`, `Submission`, `Sheet`, `Task`, plus a `TaskProgress` join model and NextAuth's `Account`/`Session`/`VerificationToken` models. Enums: `Role`, `Visibility`, `Platform`, `SubmissionVerdict`.
- **Database**: migration `20260901165000_init` applied to both the local dev DB and the **production Neon PostgreSQL instance**. `prisma/seed.ts` seeds demo Admin/Mentor/2×Trainee accounts, a sample squad, a GLOBAL roadmap sheet, and a SQUAD sheet — safe to re-run (upsert-based).
- **Auth**: NextAuth.js credentials provider (`src/lib/auth.ts`), JWT session strategy, `src/middleware.ts` for role-based route guarding (`/admin`, `/mentor`, `/trainee` prefixes), `/api/auth/register` route, and `/login` + `/register` pages.
- **WorkspaceContext** (`src/context/WorkspaceContext.tsx`): reducer-based, slice-isolated state — `task` slice (Global ⇄ Squad toggle, sheet loading, task completion) and a dormant `editor` slice reserved for the future internal C++ evaluator, exposed via `useTaskMode()` and `useCodeEditor()` hooks.
- **UI primitives** (shadcn-style, hand-written): Button, Card, Badge, Tabs, Progress, Avatar, Input, Label, Select, Dialog — all in `src/components/ui/`.
- **Dashboard components**: `DashboardShell` (role-aware sidebar nav + sign-out), `SquadCard`, `TaskList` (animated, Framer Motion), `RatingChart` (recharts), `ConsistencyHeatmap` (GitHub-style), `UsersTable` (inline role/squad editing), `CreateSquadForm`, `CreateSheetForm` (shared between Admin/GLOBAL and Mentor/SQUAD sheet creation).
- **Workspace components**: `TaskModeToggle` (animated Global/Squad switch), `FutureCodeEditor` (inert placeholder wired to the reserved editor slice), `WorkspaceTasksView` (shared view powering both `/trainee/roadmap` and `/trainee/squad-tasks`).
- **API routes**: `/api/squads` (GET/POST, role-scoped), `/api/sheets` (GET/POST, dual global+squad payload), `/api/tasks/[taskId]/progress` (PATCH, completion toggle), `/api/handles` (GET/POST, Codeforces handle linking with live verification), `/api/users` + `/api/users/[userId]` (Admin-only list/role-assign/squad-assign), `/api/cron/fetch-solves` (secured Vercel Cron job).
- **Codeforces client** (`src/lib/codeforces.ts`): isolated fetch wrapper (`fetchUserStatus`, `fetchUserInfo`, `verifyHandleExists`, URL/ID builders) reused by both the cron job and the handle-linking API.
- **Pages built and wired to real Prisma queries**:
  - Public: landing page, login, register.
  - Trainee: dashboard (rating + consistency), roadmap/squad-tasks (Dual-Task UI).
  - Mentor: dashboard (squad + trainee list), squad detail page, squad-tasks list + create-sheet modal.
  - **Admin**: overview (community stats), users (role + squad management table), squads (list + create-squad modal), roadmap (GLOBAL sheets list + create-sheet modal).
- **CI/CD**: `.github/workflows/deploy.yml` exists on disk (lint → type-check → Prisma migrate deploy → Vercel build/deploy) but is currently **untracked in git** — see Known Issues.
- **Config**: `vercel.json` (cron schedule, Hobby-plan compliant), `tailwind.config.ts`, `postcss.config.mjs`, `components.json`, `next.config.mjs`, `tsconfig.json`, `.env.example`, Next.js-appropriate `.gitignore`.
- **Security**: upgraded `next` to `14.2.35` (latest patched 14.x) to close a critical advisory found in `npm audit`.
- **Deployed**: ✅ Live on Vercel, connected to a production Neon PostgreSQL database, with `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `CRON_SECRET` configured as Vercel environment variables.
- **Production seeded**: ✅ `npm run db:seed` has been run against the production Neon database — a real Admin account (`admin@icpc-aast.com`) plus Mentor/2×Trainee/Squad/Sheets exist live. Verified via direct query: 4 users, 1 squad, 2 sheets, 5 tasks.

## ⏳ Not Yet Implemented (Recommended Next Steps)
1. **CI/CD workflow re-enable**: `.github/workflows/deploy.yml` was stripped from git tracking because the connected GitHub App lacks the `workflows` permission (GitHub rejected the push). The file still exists on disk. Either (a) grant the App the "Workflows" permission and re-add it with `git add -f .github/workflows/deploy.yml`, or (b) paste its contents manually via the GitHub web UI. Not strictly required since Vercel's own GitHub integration already auto-deploys on push.
2. **Codeforces handle linking UI**: `POST /api/handles` works, but there's no settings page yet for a Trainee to self-link their handle — currently only doable via direct API call or the seed script.
3. **Password change / profile settings page** — no UI yet for a user to change their own password after seeding/registration.
4. **Rotate the Neon database password** — the connection string was shared in plaintext in chat twice. **Do this now** from the Neon dashboard (Settings → Reset password), then update `DATABASE_URL` in Vercel's environment variables and redeploy. Standard hygiene after any credential exposure, independent of whether anything bad has happened yet.
5. **Change demo account passwords** (all currently `Password123!`) before real users start registering/using the platform — especially the Admin account.

## URLs
- **Production**: https://icpc-aast-aswan-community.vercel.app/
- **GitHub**: https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform
- **Database**: Neon PostgreSQL (production), local Postgres 17 for dev/testing.

## Data Architecture
- **Storage**: PostgreSQL via Prisma ORM. Production: Neon (serverless Postgres). Local dev: Postgres 17 in-sandbox (`icpc_aast` database).
- **Core models**: see `prisma/schema.prisma` — `User` (role-based), `Squad` (mentor-led, trainee-membered), `Sheet`/`Task` (Global-by-level or Squad-scoped), `Submission` (Codeforces-synced, deduped via `@@unique([userId, platform, problemId])`), `PlatformHandle` (per-user per-platform, rating cache), `TaskProgress` (per-user per-task completion).

## User Guide
1. Register at `/register` → lands as `TRAINEE` by default. Or sign in with a seeded demo account (see below).
2. Trainee links their Codeforces handle via `POST /api/handles` (no dedicated settings page yet — see Next Steps).
3. Trainee views `/trainee` for stats, `/trainee/roadmap` for the Global sheet, `/trainee/squad-tasks` for squad-specific tasks — toggled live via the animated switch, no page reload.
4. Mentor sees `/mentor` for their squad's trainees, `/mentor/squad/[id]` for per-trainee consistency heatmaps, and `/mentor/tasks` to create custom SQUAD sheets via a modal form.
5. Admin sees `/admin` for org-wide stats, `/admin/users` to promote/demote roles and assign trainees to squads, `/admin/squads` to create squads and assign mentors, `/admin/roadmap` to create GLOBAL sheets by training level.
6. Vercel Cron hits `/api/cron/fetch-solves` once daily (03:00 UTC), syncing every linked Codeforces handle's AC submissions and rating. (Limited to once/day on Vercel's Hobby plan — upgrade to Pro for more frequent syncs, e.g. every 6 hours.)

### Demo accounts (seeded — ✅ live on production now)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@icpc-aast.com` | `Password123!` |
| Mentor | `mentor@icpc-aast.com` | `Password123!` |
| Trainee | `trainee1@icpc-aast.com` | `Password123!` |
| Trainee | `trainee2@icpc-aast.com` | `Password123!` |

**⚠️ These credentials work on the live deployed site right now. Log in as Admin and change this password immediately, before any real users register, or delete/reset these accounts once real Admin/Mentor accounts are set up.**

## Deployment
- **Platform**: Vercel.
- **Domain**: https://icpc-aast-aswan-community.vercel.app/
- **Status**: ✅ Live — deployed, connected to production Neon database, migrations applied, seeded, `NEXTAUTH_URL` aligned to the domain above.
- **Tech Stack**: Next.js 14.2.35 + TypeScript + Tailwind + shadcn/ui + Framer Motion + Prisma 5 + NextAuth.js 4.
- **Last Updated**: 2026-09-02

## Known Issues
- `npm audit` reports 7 remaining "high" severity advisories, all rooted in `next@14.2.35`'s transitive deps (`postcss`, `glob`, `minimatch`, `@typescript-eslint/*`) — these only resolve on a Next.js 15/16 major upgrade, which is a breaking change outside the explicitly requested "Next.js 14" stack. Flagging for awareness; revisit if/when the project allows a major-version bump.
- `.github/workflows/deploy.yml` is present on disk but not committed to git (GitHub App permissions) — see Next Steps item #2.
