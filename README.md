# ICPC AAST Aswan — Competitive Programming Platform

## Project Overview
- **Name**: ICPC AAST Aswan Platform
- **Goal**: Squad-based mentorship platform for competitive programming training, with a dual global/squad task system and automated Codeforces progress tracking.
- **Stack**: Next.js 14 (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Framer Motion + Prisma ORM (PostgreSQL) + NextAuth.js, deployed on Vercel.

## ✅ Completed So Far
- **Prisma schema** (`prisma/schema.prisma`): `User`, `Squad`, `PlatformHandle`, `Submission`, `Sheet`, `Task`, plus a `TaskProgress` join model and NextAuth's `Account`/`Session`/`VerificationToken` models. Enums: `Role`, `Visibility`, `Platform`, `SubmissionVerdict`.
- **Local PostgreSQL 17** installed and running in the sandbox (`icpc_aast` database) — used to validate the schema before real deployment. Connection string lives in `.env` (git-ignored).
- **Auth**: NextAuth.js credentials provider (`src/lib/auth.ts`), JWT session strategy, `src/middleware.ts` for role-based route guarding (`/admin`, `/mentor`, `/trainee` prefixes), `/api/auth/register` route, and `/login` + `/register` pages.
- **WorkspaceContext** (`src/context/WorkspaceContext.tsx`): reducer-based, slice-isolated state — `task` slice (Global ⇄ Squad toggle, sheet loading, task completion) and a dormant `editor` slice reserved for the future internal C++ evaluator, exposed via `useTaskMode()` and `useCodeEditor()` hooks.
- **UI primitives** (shadcn-style, hand-written): Button, Card, Badge, Tabs, Progress, Avatar, Input, Label — all in `src/components/ui/`.
- **Dashboard components**: `DashboardShell` (role-aware sidebar nav + sign-out), `SquadCard`, `TaskList` (animated, Framer Motion), `RatingChart` (recharts), `ConsistencyHeatmap` (GitHub-style).
- **Workspace components**: `TaskModeToggle` (animated Global/Squad switch), `FutureCodeEditor` (inert placeholder wired to the reserved editor slice), `WorkspaceTasksView` (shared view powering both `/trainee/roadmap` and `/trainee/squad-tasks`).
- **API routes**: `/api/squads` (GET/POST, role-scoped), `/api/sheets` (GET/POST, dual global+squad payload), `/api/tasks/[taskId]/progress` (PATCH, completion toggle), `/api/handles` (GET/POST, Codeforces handle linking with live verification), `/api/cron/fetch-solves` (secured Vercel Cron job).
- **Codeforces client** (`src/lib/codeforces.ts`): isolated fetch wrapper (`fetchUserStatus`, `fetchUserInfo`, `verifyHandleExists`, URL/ID builders) reused by both the cron job and the handle-linking API.
- **Pages built and wired to real Prisma queries**: landing page, login, register, Trainee dashboard (rating + consistency), Trainee roadmap/squad-tasks (Dual-Task UI), Mentor dashboard (squad + trainee list), Mentor squad detail page, Mentor squad-tasks list page.
- **CI/CD**: `.github/workflows/deploy.yml` (lint → type-check → Prisma migrate deploy → Vercel build/deploy), `vercel.json` (cron schedule).
- **Config**: `tailwind.config.ts`, `postcss.config.mjs`, `components.json`, `next.config.mjs`, `tsconfig.json`, `.env.example`, Next.js-appropriate `.gitignore`.
- **Security**: upgraded `next` to `14.2.35` (latest patched 14.x) to close a critical advisory found in `npm audit`; remaining 7 "high" advisories only clear on a Next 15/16 major upgrade (breaking change, out of scope for the requested 14.x stack) — see Known Issues below.

## ⏳ Not Yet Implemented (Recommended Next Steps)
1. **Admin pages**: `/admin` (org-wide overview), `/admin/users` (role management/mentor assignment), `/admin/squads` (create/manage squads — API already exists), `/admin/roadmap` (create/manage GLOBAL sheets — API already exists).
2. **Mentor "New Sheet" form**: `/mentor/tasks/new` (the page directory exists; the form UI calling `POST /api/sheets` with `visibility=SQUAD` still needs to be written).
3. **`prisma/seed.ts`**: seed script for demo Admin/Mentor/Trainee users + a sample squad and sheet (referenced in `package.json` as `db:seed` but not yet written).
4. **Run the actual migration**: `npx prisma migrate dev --name init` was NOT yet executed against the local `icpc_aast` DB — schema is written and validated by eye, but not migration-tested. **Do this first before running the app.**
5. **`npm run build` smoke test**: not yet run — do this after the migration to catch any TypeScript/route errors before deploying.
6. **GitHub push**: repo is git-initialized locally but **not yet connected to GitHub** — `setup_github_environment` returned "no session found". Connect GitHub via the platform's **#github** tab, then I can push immediately.
7. **Vercel project link**: `vercel.json` cron config is ready, but no Vercel project has been linked/deployed yet. This requires either your own Vercel account (CLI `vercel link` + env var setup) or connecting the GitHub repo to Vercel's dashboard for auto-deploy on push.
8. **Squad assignment UI**: no UI yet for an Admin to assign a Trainee to a Squad or a Mentor to a Squad (schema/relations support it; needs an admin form + API route, e.g. `PATCH /api/users/[id]`).

## URLs
- **Local dev**: not started in this session — run `npm run build && npm run dev` after completing the migration step above.
- **Production**: not deployed yet (pending GitHub connection + Vercel project link).
- **GitHub**: not connected yet.

## Data Architecture
- **Storage**: PostgreSQL via Prisma ORM. Local dev DB running in-sandbox (`icpc_aast`); production should use a managed provider (Neon/Supabase/Vercel Postgres).
- **Core models**: see `prisma/schema.prisma` — `User` (role-based), `Squad` (mentor-led, trainee-membered), `Sheet`/`Task` (Global-by-level or Squad-scoped), `Submission` (Codeforces-synced, deduped via `@@unique([userId, platform, problemId])`), `PlatformHandle` (per-user per-platform, rating cache), `TaskProgress` (per-user per-task completion).

## User Guide (once deployed/running)
1. Register at `/register` → lands as `TRAINEE` by default.
2. Trainee links their Codeforces handle via `POST /api/handles` (UI for this still needs a small settings page — not yet built).
3. Trainee views `/trainee` for stats, `/trainee/roadmap` for the Global sheet, `/trainee/squad-tasks` for squad-specific tasks — toggled live via the animated switch, no page reload.
4. Mentor (promoted manually via DB/seed for now — no promotion UI yet) sees `/mentor` for their squad's trainees and `/mentor/tasks` for sheets they've authored.
5. Vercel Cron hits `/api/cron/fetch-solves` once daily (03:00 UTC) automatically once deployed, syncing every linked Codeforces handle's AC submissions and rating. (Limited to once/day on Vercel's Hobby plan — upgrade to Pro for more frequent syncs, e.g. every 6 hours.)

## Deployment
- **Platform target**: Vercel (per user's explicit stack requirement — outside this sandbox's native Cloudflare Pages tooling).
- **Status**: ❌ Not deployed. Code is complete enough to attempt a build; migration + build smoke test + GitHub connection are the immediate blockers.
- **Tech Stack**: Next.js 14.2.35 + TypeScript + Tailwind + shadcn/ui + Framer Motion + Prisma 5 + NextAuth.js 4.
- **Last Updated**: 2026-09-01

## Known Issues
- `npm audit` reports 7 remaining "high" severity advisories, all rooted in `next@14.2.35`'s transitive deps (`postcss`, `glob`, `minimatch`, `@typescript-eslint/*`) — these only resolve on a Next.js 15/16 major upgrade, which is a breaking change outside the explicitly requested "Next.js 14" stack. Flagging for awareness; revisit if/when the project allows a major-version bump.
