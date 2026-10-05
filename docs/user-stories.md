# ICPC AAST Aswan — User Stories (Admin & Trainee)

This document is the product backlog for the ICPC AAST Aswan Community Platform.
It covers the two roles the platform supports today — **ADMIN** and **TRAINEE** —
and every story is grounded in a route, component, or API that actually exists in
this repository.

- **Format:** `As a <role>, I want <capability>, so that <benefit>.`
- **Acceptance criteria** list the observable behaviour, including the real
  route/endpoint that implements it.
- **Priority:** `MUST` (core, shipped) · `SHOULD` (shipped, minor gaps) ·
  `COULD` (backend ready, UI pending — see [Backlog](#backlog-not-yet-delivered)).

---

## 1. Roles & Access Model

| Role | Home | Can reach |
| --- | --- | --- |
| `ADMIN` | `/admin` | `/admin`, `/trainee`, `/scoreboard`, `/settings` |
| `TRAINEE` | `/trainee` | `/trainee`, `/scoreboard`, `/settings` |

- Route protection is enforced centrally in `src/middleware.ts` (`ROLE_PREFIXES`
  + `withAuth`), not inside individual pages. `/admin` is `ADMIN`-only.
- New registrations always land in `TRAINEE`; only an existing Admin can promote
  someone to `ADMIN`.
- An unauthenticated visit to any protected route is redirected to
  `/login?callbackUrl=<path>` and returned to that path after sign-in.
- An authenticated user on a route their role cannot use is bounced to their own
  home (`/admin` or `/trainee`) instead of seeing a blank 403.

---

## 2. Cross-Cutting Stories (both roles)

### AUTH-1 — Register an account · MUST
- As a **visitor**, I want to register with my name, email, password, and
  optional Codeforces handle, so that I can join the community.
- **AC:**
  - Form at `/register` validates name, email, password (≥ 8 chars), and
    password confirmation, and requires accepting the honor code.
  - `POST /api/auth/register` creates the user as `TRAINEE`, hashes the password
    with bcrypt, and returns `409` on a duplicate email.
  - On success the user is signed in automatically and sent to `/trainee`.
  - The Codeforces handle field shows a live preview of the handle and the
    "+20 XP upon verification" incentive.

### AUTH-2 — Sign in · MUST
- As a **registered member**, I want to sign in with my email **or** Codeforces
  handle, so that I can reach my dashboard.
- **AC:**
  - Form at `/login` accepts either form of identifier
    (`src/lib/validations/auth.ts` → `loginSchema`).
  - `authorize()` in `src/lib/auth.ts` looks the user up by email first, then by
    linked handle via `platformHandle.findFirst`, and verifies the bcrypt hash.
  - Wrong credentials show "Invalid handle/email or password" without leaking
    which field was wrong.
  - After sign-in the user is sent to a validated same-origin `callbackUrl` if
    present, otherwise to their role home (`ADMIN → /admin`, `TRAINEE → /trainee`).
  - One-click demo logins (Trainee / Admin) are offered for evaluation.

### AUTH-3 — Sign out · MUST
- As a **signed-in member**, I want to log out from the header, so that I can
  secure my session on a shared machine.
- **AC:** The header logout button calls `signOut({ callbackUrl: "/" })` and
  returns to the public landing page.

### AUTH-4 — Role-aware navigation · MUST
- As a **signed-in member**, I want a header that only shows the tabs my role can
  use, so that navigation is unambiguous.
- **AC:**
  - `DashboardShell` renders Codeforces-style chrome: brand, live server clock,
    light/dark theme toggle, role chip, user link, and logout.
  - `NAV_BY_ROLE` gives **ADMIN** `Home · Community Settings · Scoreboard ·
    Settings` and **TRAINEE** `Home · Dashboard · Scoreboard · Settings`.
  - The current section's tab is highlighted, including on sub-paths.

---

## 3. ADMIN User Stories

### 3.1 Community Oversight

#### ADMIN-1 — View community settings & stats · MUST
- As an **Admin**, I want one control center that summarises the community, so
  that I can see its health at a glance.
- **AC:** `/admin` shows four stat cards — Total Community Members, Active
  Trainees, Administrators, and Training Groups & Labs — computed live from
  `prisma.user` and `prisma.squad`.

#### ADMIN-2 — View active training groups · MUST
- As an **Admin**, I want to see every training group and its size, so that I
  can plan rooms and capacity.
- **AC:** `/admin` lists each squad as a card with its name, member count
  (`_count.members`), description, and an auto-mapped lab room
  (Room 101/102/201 or the ICPC Training Lab).

#### ADMIN-3 — Create a training group · MUST
- As an **Admin**, I want to create a new training group, so that I can organise
  trainees by level.
- **AC:** `CreateSquadForm` opens a dialog (name required, description optional)
  and calls `POST /api/squads`; the API rejects non-admins with `403` and
  validates length via zod. The page refreshes with the new group.

### 3.2 Member & Role Management

#### ADMIN-4 — Browse and search members · MUST
- As an **Admin**, I want to search and filter the member list, so that I can
  find a specific trainee quickly.
- **AC:** `UsersTable` on `/admin` supports free-text search (name, email,
  group), a role filter (`All / Trainee / Admin`), and a group filter
  (`All / Unassigned / <group>`), plus an "N of M members" counter.

#### ADMIN-5 — Change a member's role · MUST
- As an **Admin**, I want to promote a trainee to Admin or demote an Admin, so
  that I can delegate moderation.
- **AC:** The inline role dropdown calls `PATCH /api/users/[userId]`; it is
  Admin-only (`403` otherwise), validates the role via zod, returns `404` for a
  missing user (Prisma `P2025`), and blocks an Admin from removing their **own**
  Admin role (`400`).

#### ADMIN-6 — Assign a trainee to a training group · MUST
- As an **Admin**, I want to (re)assign a member to a group or leave them
  unassigned, so that sheets and scoreboards reflect the right cohort.
- **AC:** The inline group dropdown calls `PATCH /api/users/[userId]` with
  `squadId` (or `null` for unassigned); the API verifies the squad exists
  (`400` otherwise) and shows an inline "Saving changes…" state.

#### ADMIN-7 — Reset a member's password · MUST
- As an **Admin**, I want to generate a temporary password for a member, so that
  I can restore access when they are locked out.
- **AC:** The "Reset Password" action opens a confirmation dialog and calls
  `POST /api/users/[userId]/reset-password` (Admin-only). A readable random
  password (e.g. `swift-falcon-4821`) is shown **once** with a copy button,
  stored only as a bcrypt hash, and the member can change it later in Settings.

### 3.3 Curriculum & Content

#### ADMIN-8 — Create a global roadmap sheet · MUST
- As an **Admin**, I want to publish a global sheet for a training level, so
  that whole levels get a shared problem set.
- **AC:** `CreateSheetForm` with `visibility="GLOBAL"` captures a title, optional
  description, a level (1–5), and one or more tasks (title, problem URL,
  platform, optional rating), then `POST /api/sheets`. The API is Admin-only,
  requires `level`, and rejects invalid Codeforces URLs with a descriptive `400`.

#### ADMIN-9 — Create a group-scoped sheet · SHOULD
- As an **Admin**, I want to publish a sheet to one specific group, so that a
  cohort can get tailored problems.
- **AC:** `CreateSheetForm` with `visibility="SQUAD"` requires a `squadId` and
  posts to `POST /api/sheets`; the API is Admin-only and requires `squadId`.

### 3.4 Engagement & Reporting

#### ADMIN-10 — Record session attendance · COULD
- As an **Admin**, I want to log attendance for a session, so that XP reflects
  real participation.
- **AC:** `POST /api/attendance` (Admin-only) records presence and awards
  `+30` XP (or `+50` for a bootcamp, `+5` extra when active); marking a member
  absent deducts atomically. *(Backend ready; no admin UI surface yet.)*

#### ADMIN-11 — Review the community scoreboard · MUST
- As an **Admin**, I want to view the XP/rating leaderboard, so that I can
  recognise top performers.
- **AC:** `/scoreboard` renders `MasterScoreboard` with a podium, search, group
  filter, and sort by rating / solved / attendance / score.

#### ADMIN-12 — Manage my own account · MUST
- As an **Admin**, I want to link my Codeforces handle and change my password,
  so that my own profile is complete and secure.
- **AC:** `/settings` exposes the Codeforces handle form and the change-password
  form — identical to the trainee experience (see TR-4 / TR-5).

---

## 4. TRAINEE User Stories

### 4.1 Getting Started

#### TR-1 — Join the community · MUST
- As a **new trainee**, I want to register and be taken straight to my
  dashboard, so that I can start immediately.
- **AC:** See AUTH-1; new users are always `TRAINEE` and land on `/trainee`.

#### TR-2 — See my personal dashboard · MUST
- As a **trainee**, I want a dashboard with my key competitive-programming
  stats, so that I can track my progress.
- **AC:** `/trainee` shows four stat cards — Codeforces Handle (with a "Link
  Handle" shortcut when unlinked), CF Rating & Tier (colour-tiered badge via
  `cfRatingToRank`), Problems Solved (count of synced submissions), and Training
  Lab (my group name + room).

### 4.2 Codeforces Integration

#### TR-3 — Link my Codeforces handle · MUST
- As a **trainee**, I want to link my real Codeforces account, so that my solves
  and rating sync automatically.
- **AC:**
  - `/settings` → `HandleLinkForm` posts to `POST /api/handles` with
    `platform: "CODEFORCES"`; the handle is verified against Codeforces before
    linking, and duplicate/handled claims are rejected.
  - On link, recent accepted submissions are synced and reported
    ("Synced N solved problems…").
  - The linked state shows handle, current/max rating, and rank badge, with
    "Sync solves now" and "Unlink handle" actions.

#### TR-4 — Sync my latest solves on demand · MUST
- As a **trainee**, I want to refresh my Codeforces data, so that the dashboard
  and sheets reflect what I solved today.
- **AC:** `POST /api/handles/sync` refreshes rating and imports new AC
  submissions, honours a 10-second cooldown (`429`), and reports how many new
  solves were found. A daily cron job does the same automatically.

#### TR-5 — Change my password · MUST
- As a **trainee**, I want to change my password, so that I can secure my
  account after receiving a temporary one.
- **AC:** `/settings` → `ChangePasswordForm` requires the current password,
  enforces ≥ 8 characters and a matching confirmation, and calls
  `PATCH /api/users/me/password` (verifies the current password, re-hashes with
  bcrypt, returns `400` if the current password is wrong).

#### TR-6 — Verify handle ownership · COULD
- As a **trainee**, I want an anti-impersonation verification flow, so that
  nobody can claim my handle.
- **AC:** `HandleVerificationWizard` + `POST /api/handles/verify` generate a
  server-stored code (`AAST-XXXXX`), read the Codeforces profile back, and only
  confirm when the code is present — awarding `+20 XP` at most once.
  *(Backend + component exist; the settings page currently uses the direct
  `HandleLinkForm` path.)*

### 4.3 Learning & Recognition

#### TR-7 — Track solve activity and rating over time · MUST
- As a **trainee**, I want charts of my solves and rating, so that I can see my
  consistency.
- **AC:** `/trainee` renders `RatingChart` (problem ratings over time) and
  `ConsistencyHeatmap` (solves per day) from my synced submissions.

#### TR-8 — Follow my sheets and auto-complete Codeforces tasks · COULD
- As a **trainee**, I want my Codeforces sheet tasks to complete automatically
  when I solve them, so that I never log solves by hand.
- **AC:** `GET /api/sheets` returns `{ global, squad }` sheets with
  per-task completion; Codeforces tasks are auto-derived from real synced AC
  submissions (manual completion is blocked with a clear message). Squad tasks
  are access-controlled to my own group. *(API ready; no roadmap page UI yet —
  `/trainee/roadmap` and `/trainee/squad-tasks` redirect to `/trainee`.)*

#### TR-9 — Earn XP from puzzles and learning materials · COULD
- As a **trainee**, I want daily puzzles and weekly material check-ins to award
  XP, so that I stay engaged.
- **AC:** `POST /api/puzzle` and `POST /api/material` resolve the correct answer
  and XP amount server-side (never from the client) and award idempotently per
  puzzle/day or material. *(APIs ready; no trainee UI surface yet.)*

#### TR-10 — Compete on the scoreboard · MUST
- As a **trainee**, I want to see where I rank, so that I can aim higher.
- **AC:** `/scoreboard` shows the leaderboard with podium, search, group filter,
  and sorting by rating / solved / attendance / XP.

---

## 5. Acceptance-Criteria Coverage Map

| Story | Route / Component | Endpoint(s) | Status |
| --- | --- | --- | --- |
| AUTH-1 / TR-1 | `/register` | `POST /api/auth/register` | Shipped |
| AUTH-2 | `/login` | `POST /api/auth/[...nextauth]` | Shipped |
| AUTH-3 / AUTH-4 | `DashboardShell` | `signOut` | Shipped |
| AUTH role guard | `src/middleware.ts` | — | Shipped |
| ADMIN-1,2,3 | `/admin`, `CreateSquadForm` | `POST /api/squads` | Shipped |
| ADMIN-4,5,6,7 | `UsersTable` | `GET/PATCH /api/users`, `POST /api/users/[id]/reset-password` | Shipped |
| ADMIN-8,9 | `CreateSheetForm` (`GLOBAL` / `SQUAD`) | `POST /api/sheets` | Shipped |
| ADMIN-10 | `/admin` (`AdminAttendanceManager` / `InstructorAttendance`) | `POST /api/attendance` | Shipped |
| ADMIN-11 / TR-10 | `/scoreboard`, `MasterScoreboard` | Real Prisma Users + Submissions | Shipped |
| ADMIN-12 / TR-3,5 | `/settings`, `HandleLinkForm`, `ChangePasswordForm` | `POST/DELETE /api/handles`, `PATCH /api/users/me/password` | Shipped |
| TR-2,7 | `/trainee`, `RatingChart`, `ConsistencyHeatmap` | — | Shipped |
| TR-4 | `HandleLinkForm` | `POST /api/handles/sync`, `POST /api/cron/fetch-solves` | Shipped |
| TR-6 | `/settings` (`SettingsHandleManager` + `HandleVerificationWizard`) | `POST /api/handles/verify` | Shipped |
| TR-8 | `/trainee`, `/trainee/roadmap`, `/trainee/squad-tasks` (`WorkspaceTasksView`) | `GET /api/sheets`, `PATCH /api/tasks/[taskId]/progress` | Shipped |
| TR-9 | `/trainee` (`DailyPuzzleCard` + `LearningHubCard`) | `POST /api/puzzle`, `POST /api/material` | Shipped |

---

## 6. Delivered Backlog Milestones

All 5 backlog items from the master plan have been implemented and connected end-to-end:

1. ✅ **Roadmap & Squad Sheets UI for Trainees (TR-8)**:
   - Mounted `WorkspaceTasksView` on `/trainee` (via interactive tabs) and dedicated routes `/trainee/roadmap` (GLOBAL) and `/trainee/squad-tasks` (SQUAD).
   - Codeforces tasks automatically derived from verified AC submissions; manual progress updates supported for custom tasks.

2. ✅ **Daily Puzzle & Learning Hub UI (TR-9)**:
   - Integrated `DailyPuzzleCard` on `/trainee` connected to `POST /api/puzzle` with server-side validation and Cairo midnight reset countdown.
   - Built and integrated `LearningHubCard` on `/trainee` connected to `POST /api/material` for weekly slides, video lectures, and MCQ check-ins awarding +15 XP.

3. ✅ **Admin Attendance UI (ADMIN-10)**:
   - Built and mounted `AdminAttendanceManager` on `/admin` under the "Session Attendance (XP)" tab.
   - Instructors and Admins can record session presence, bonus active participation, and immediately synchronize the XP ledger via `POST /api/attendance`.

4. ✅ **Handle Verification Wizard in Settings (TR-6)**:
   - Integrated `SettingsHandleManager` into `/settings` providing both direct linking and the anti-impersonation `HandleVerificationWizard`.
   - Generates server-stored temporary token (`AAST-XXXXX`), confirms via Codeforces API profile, and awards +20 XP.

5. ✅ **Live Scoreboard Data (ADMIN-11 / TR-10)**:
   - `/scoreboard` now aggregates real Prisma database users, their verified Codeforces handles, actual problem solves, rating tiers, and live XP ledger transactions.

---

*Roles are defined in `prisma/schema.prisma` (`enum Role { ADMIN TRAINEE }`).
All endpoints enforce auth/role server-side; UI filtering is never the only
guard.*
