# ICPC AAST Aswan — Competitive Programming Platform

## Project Overview
- **Name**: ICPC AAST Aswan Platform
- **Goal**: Squad-based mentorship platform for competitive programming training, with a dual global/squad task system and automated Codeforces progress tracking.
- **Stack**: Next.js 14 (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Framer Motion + Prisma ORM (PostgreSQL) + NextAuth.js, deployed on Vercel.

## ✅ Completed So Far
- **Prisma schema** (`prisma/schema.prisma`): `User`, `Squad`, `PlatformHandle`, `Submission`, `Sheet`, `Task`, plus a `TaskProgress` join model and NextAuth's `Account`/`Session`/`VerificationToken` models. Enums: `Role`, `Visibility`, `Platform`, `SubmissionVerdict`.
- **Database**: migration `20260901165000_init` applied to both the local dev DB and the **production Neon PostgreSQL instance**. `prisma/seed.ts` seeds demo Admin/Mentor/2×Trainee accounts, a sample squad, a GLOBAL roadmap sheet, and a SQUAD sheet — safe to re-run (upsert-based).
- **Auth**: NextAuth.js credentials provider (`src/lib/auth.ts`), JWT session strategy, `src/middleware.ts` for role-based route guarding (`/admin`, `/mentor`, `/trainee`, `/settings` prefixes), `/api/auth/register` route, and `/login` + `/register` pages.
- **WorkspaceContext** (`src/context/WorkspaceContext.tsx`): reducer-based, slice-isolated state — `task` slice (Global ⇄ Squad toggle, sheet loading, task completion) and a dormant `editor` slice reserved for the future internal C++ evaluator, exposed via `useTaskMode()` and `useCodeEditor()` hooks.
- **UI primitives** (shadcn-style, hand-written): Button, Card, Badge, Tabs, Progress, Avatar, Input, Label, Select, Dialog — all in `src/components/ui/`.
- **Dashboard components**: `DashboardShell` (role-aware sidebar nav + sign-out + Settings link), `SquadCard`, `TaskList` (animated, Framer Motion), `RatingChart` (recharts), `ConsistencyHeatmap` (GitHub-style), `UsersTable` (inline role/squad editing + **Admin-initiated password reset dialog**), `CreateSquadForm`, `CreateSheetForm` (shared between Admin/GLOBAL and Mentor/SQUAD sheet creation), `HandleLinkForm` (self-service Codeforces link/unlink with live verification), `ChangePasswordForm` (self-service password change).
- **Workspace components**: `TaskModeToggle` (animated Global/Squad switch), `FutureCodeEditor` (inert placeholder wired to the reserved editor slice), `WorkspaceTasksView` (shared view powering both `/trainee/roadmap` and `/trainee/squad-tasks`).
- **API routes**: `/api/squads` (GET/POST, role-scoped), `/api/sheets` (GET/POST, dual global+squad payload), `/api/tasks/[taskId]/progress` (PATCH, completion toggle), `/api/handles` (GET/POST/**DELETE**, Codeforces handle linking with live verification + **immediate submission sync** + self-service unlink with cascade-delete), `/api/users` + `/api/users/[userId]` (Admin-only list/role-assign/squad-assign), `/api/users/me/password` (**PATCH**, self-service password change with current-password verification), `/api/users/[userId]/reset-password` (**POST**, Admin-only — generates and sets a random one-time temporary password for any user, no knowledge of the old password required), `/api/cron/fetch-solves` (secured Vercel Cron job, once daily).
- **Codeforces client** (`src/lib/codeforces.ts`): isolated fetch wrapper (`fetchUserStatus`, `fetchUserInfo`, `verifyHandleExists`, URL/ID builders). **Submission sync logic** (`src/lib/syncSubmissions.ts`): shared, idempotent fetch+upsert-AC-submissions function used by BOTH the daily cron job and the immediate on-link sync, so a newly-linked handle's dashboard populates in seconds instead of waiting up to 24h for the next cron run.
- **Pages built and wired to real Prisma queries**:
  - Public: landing page, login, register.
  - Trainee: dashboard (rating + consistency), roadmap/squad-tasks (Dual-Task UI).
  - Mentor: dashboard (squad + trainee list), squad detail page, squad-tasks list + create-sheet modal.
  - **Admin**: overview (community stats), users (role + squad management table), squads (list + create-squad modal), roadmap (GLOBAL sheets list + create-sheet modal).
  - **Settings** (`/settings`, all roles): link/unlink Codeforces handle with live CF-side verification, change own password with current-password check — the two previously-missing self-service flows.
  - **Admin → Users** (`/admin/users`): now also includes a **"Reset Password" action per user row** — opens a confirmation dialog, generates a random temporary password (e.g. `swift-falcon-4821`) server-side, sets it immediately, and displays it once (with a copy-to-clipboard button) for the Admin to relay to the user through a secure channel. Covers the "Mentor/Trainee forgot their password" case without any email-provider dependency.
- **CI/CD**: `.github/workflows/deploy.yml` exists on disk (lint → type-check → Prisma migrate deploy → Vercel build/deploy) but is currently **untracked in git** — see Known Issues.
- **Config**: `vercel.json` (cron schedule, Hobby-plan compliant), `tailwind.config.ts`, `postcss.config.mjs`, `components.json`, `next.config.mjs`, `tsconfig.json`, `.env.example`, Next.js-appropriate `.gitignore`.
- **Security**: upgraded `next` to `14.2.35` (latest patched 14.x) to close a critical advisory found in `npm audit`. Neon database password rotated (Sept 2026) after the connection string was exposed in plaintext chat during setup — `DATABASE_URL` updated on Vercel, verified working end-to-end (login + `/admin` + session all confirmed live post-rotation).
- **Deployed**: ✅ Live on Vercel, connected to a production Neon PostgreSQL database, with `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `CRON_SECRET` configured as Vercel environment variables.
- **Production seeded**: ✅ `npm run db:seed` has been run against the production Neon database — a real Admin account (`admin@icpc-aast.com`) plus Mentor/2×Trainee/Squad/Sheets exist live. Verified via direct query: 4 users, 1 squad, 2 sheets, 5 tasks.

## ⏳ Not Yet Implemented (Recommended Next Steps)
1. **CI/CD workflow re-enable**: `.github/workflows/deploy.yml` was stripped from git tracking because the connected GitHub App lacks the `workflows` permission (GitHub rejected the push). The file still exists on disk. Either (a) grant the App the "Workflows" permission and re-add it with `git add -f .github/workflows/deploy.yml`, or (b) paste its contents manually via the GitHub web UI. Not strictly required since Vercel's own GitHub integration already auto-deploys on push.
2. **Change demo account passwords** (all currently `Password123!`) before real users start registering/using the platform — especially the Admin account. Now self-serviceable via `/settings`.
3. **Multi-platform handle support** — `PlatformHandle` schema and `/settings` UI are Codeforces-only for now (`Platform` enum also has `VJUDGE`/`INTERNAL` for future use).

> **Note**: Self-service "forgot password via email" (a `/login` → "Forgot password?" → email reset link flow) was considered and explicitly **not built** per product decision — the Admin-initiated reset (`/admin/users` → Reset Password) fully covers the "user forgot their password" case without adding a third-party email provider dependency. Revisit only if a real need for user-initiated (no-Admin) self-recovery emerges.

## URLs
- **Production**: https://icpc-aast-aswan-community.vercel.app/
- **GitHub**: https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform
- **Database**: Neon PostgreSQL (production), local Postgres 17 for dev/testing.

## Data Architecture
- **Storage**: PostgreSQL via Prisma ORM. Production: Neon (serverless Postgres). Local dev: Postgres 17 in-sandbox (`icpc_aast` database).
- **Core models**: see `prisma/schema.prisma` — `User` (role-based), `Squad` (mentor-led, trainee-membered), `Sheet`/`Task` (Global-by-level or Squad-scoped), `Submission` (Codeforces-synced, deduped via `@@unique([userId, platform, problemId])`), `PlatformHandle` (per-user per-platform, rating cache), `TaskProgress` (per-user per-task completion).

## User Guide
1. Register at `/register` → lands as `TRAINEE` by default. Or sign in with a seeded demo account (see below).
2. Any signed-in user opens `/settings` to link/unlink their Codeforces handle (live-verified against the CF API before saving, with solved problems synced immediately so the dashboard populates within seconds) and to change their own password (requires the current password).
3. Trainee views `/trainee` for stats, `/trainee/roadmap` for the Global sheet, `/trainee/squad-tasks` for squad-specific tasks — toggled live via the animated switch, no page reload. A "Link your handle" shortcut appears on `/trainee` straight to `/settings` if no handle is linked yet.
4. Mentor sees `/mentor` for their squad's trainees, `/mentor/squad/[id]` for per-trainee consistency heatmaps, and `/mentor/tasks` to create custom SQUAD sheets via a modal form.
5. Admin sees `/admin` for org-wide stats, `/admin/users` to promote/demote roles, assign trainees to squads, and **reset any user's password** (generates a one-time temporary password to relay to them), `/admin/squads` to create squads and assign mentors, `/admin/roadmap` to create GLOBAL sheets by training level.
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

## Fixed Bugs (log)
- **Dashboard stayed empty (Rating Chart / Total Solved = 0) right after linking a Codeforces handle** (found + fixed 2026-09-02): the `Submission` table — which both the Rating Chart and the "Total Solved" stat read from — was only ever populated by the daily Vercel Cron job (`03:00 UTC`, once/day on the Hobby plan). A user linking their handle mid-day saw an empty dashboard for up to 24h with no indication anything had worked. Fixed by extracting the fetch+upsert logic into a shared `syncHandleSubmissions()` (`src/lib/syncSubmissions.ts`) and calling it **immediately** after a successful handle link in `POST /api/handles`, in addition to the existing daily cron (which still runs to catch newly-solved problems going forward). The link-success message now also reports how many problems were synced (e.g. "Synced 364 solved problems"). Verified locally by linking a real, highly-active CF handle (`jiangly`) and confirming 364 submissions synced in ~2.6s and the dashboard updated on the very next page load — then unlinked to confirm cascade-delete still correctly clears `Submission` rows via `onDelete: Cascade`.
- **500 on duplicate Codeforces handle link** (found + fixed 2026-09-02): `PlatformHandle` enforces `@@unique([platform, handle])` — one CF handle can only be linked to one platform account. Linking an already-claimed handle threw an unhandled Prisma `P2002` error, surfaced as a raw 500. Now caught and returned as a proper `409 Conflict` with a clear message. Found via a live production test (trying to link the seed's "tourist" handle, already claimed by `trainee1`, onto `trainee2`) — not caught by local build/smoke testing alone, since the seeded local DB has the same pre-existing link. Also removed a redundant Codeforces API call in the same route (previously called both `verifyHandleExists` and `fetchUserInfo`, doubling CF API hits per link attempt).
- **`/settings` unauthenticated-access log noise** (found + fixed 2026-09-02): `/settings` wasn't listed in `middleware.ts`'s `matcher`, so it fell through to the page's own `getServerSession` check, which threw a benign `TypeError: Cannot read properties of null (reading 'user')` before the redirect fired. Fixed by adding `/settings` to both `ROLE_PREFIXES` and `matcher`.
- `.github/workflows/deploy.yml` is present on disk but not committed to git (GitHub App permissions) — see Next Steps item #1.
