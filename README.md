# ICPC AAST Aswan Community Platform

<p align="center">
  <img src="/images/221.jpeg" alt="ICPC AAST Aswan Logo" width="130" height="130" />
</p>

<p align="center">
  <strong>The Official Competitive Programming Platform for AASTMT Aswan Campus</strong><br>
  <em>"Don't stop trying. Sometimes you will reach."</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-14.2-black?style=flat-square&logo=next.js" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-blue?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-38bdf8?style=flat-square&logo=tailwind-css" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Prisma-5.x-2d3748?style=flat-square&logo=prisma" alt="Prisma" />
  <img src="https://img.shields.io/badge/NextAuth.js-4.x-purple?style=flat-square&logo=auth0" alt="NextAuth" />
  <img src="https://img.shields.io/badge/Codeforces-API_Tracked-red?style=flat-square&logo=codeforces" alt="Codeforces" />
</p>

---

## 📌 Overview

The **ICPC AAST Aswan Community Platform** is a competitive programming training hub and community portal built for the Arab Academy for Science, Technology, and Maritime Transport (AASTMT) Aswan Campus.

Engineered with the authentic design language and workflows of **Codeforces**, the platform unifies all training cohorts (**Beginners / Level 0**, **Level 0.5 Accelerated**, and **Intermediate / Level 1**), automated problem verification from Codeforces, in-person lab session attendance, and an XP-based community leaderboard.

---

## ✨ Key Features & Architecture

### 🏛️ Authentic Codeforces Interface & Seamless Navigation
- **Pixel-Accurate Codeforces Theme**: Classic CF Light mode and Dark mode with smooth 300ms fade transitions on all surfaces, inputs, and text.
- **Unified Navigation Strip**: Consistent header tabs across all views (`HOME`, `SCOREBOARD`, `COMMUNITY SETTINGS`, `ATTENDANCE`, `DAILY PUZZLE`, `SETTINGS`).
- **Unified Scoreboard Routing**: Clicking Scoreboard anywhere on the platform seamlessly displays the master XP standings without unexpected redirects or fragmented views.
- **Live Server Clock & UTC Indicators**: Codeforces-authentic status bar and multi-language controls.
- **Permanent High-Fidelity Emblem**: Dedicated vector SVG component (`AswanEmblem.tsx`) rendering the official Egyptian temple pylon, Nile felucca with tricolor sail, and glowing river waves.

### 🏆 Community Scoreboard (XP-Ranked)
- **Pure Merit Progression**: Trainees are ranked strictly by total XP earned through sheet problem solves, lab attendance, daily puzzles, and contest participation.
- **Cohort Categorization**: Real-time filtering by training group (Beginners in Room 101, Accelerated in Room 102, Intermediate in Room 201).
- **Podium Showcase**: Top 3 trainee spotlight featuring total XP and verified Codeforces rank tiers (Newbie to Master).

### ⚙️ Simplified Community Settings & Admin Control Hub (`/admin`)
Unified and easy to manage across 6 dedicated sections:
1. **📢 Announcements & Broadcasts**:
   - Create, edit, delete, and pin announcements.
   - Configure call-to-action buttons (e.g. "View Scoreboard", "Open Attendance").
   - Instant synchronization to the Home page main feed.
2. **👥 Trainees & Members Directory**:
   - Live search by Name, Email, or Codeforces handle.
   - Filter by Level, Room (Room 101, 102, 201), or Role.
   - 1-click Cohort change dropdown.
   - Role promotion (Admin ↔ Trainee) with confirmation safety modals.
   - 1-click temporary password generation with copy-to-clipboard.
3. **🏛️ Cohorts & Physical Training Labs**:
   - Clear overview of the 3 active labs:
     - **Beginners (Level 0)** • Room 101 (Lab A) • Coach: Eng. Ahmed Maher
     - **Level 0.5 (Accelerated)** • Room 102 (Lab B) • Coaches: Eng. Omar Taha & Amr Aswan
     - **Intermediate (Level 1)** • Room 201 (Lab C) • Coaches: Eng. Sarah Nabil & Ziad El-Sayed
   - Quick "Create Cohort" modal and lab capacity tracking.
4. **📅 Live Attendance & XP Engine**:
   - Take attendance for in-person training sessions and bootcamps.
   - Filter trainees by group and mark presence (+30 XP) & active participation (+5 XP).
   - "Mark All Present" convenience action.
   - Real-time commits to the persistent XP ledger and scoreboard.
5. **📝 Curriculum Problem Sheets**:
   - Full visibility into Global Level 0, 0.5, 1, and Cohort-targeted problem sheets.
   - View assigned problems, platforms, ratings, and direct problem links.
   - Create new Global or Cohort sheets with Codeforces problem URLs.
6. **⚙️ Platform Configuration & Sync Utilities**:
   - Community metadata (Motto, Academic Season "ECPC 2026 Master Plan", Headquarters).
   - One-click Codeforces API Sync tool to refresh ratings and AC submissions for all members.
   - Quick navigation shortcuts.

### ⚡ Automated Codeforces Integration
- **Live Submission Sync**: Automatic synchronization of accepted (`AC`) problem submissions directly from Codeforces API.
- **Instant On-Link Syncing**: When a trainee links their Codeforces handle, past solves populate in seconds without waiting for daily cron runs.
- **Anti-Impersonation Handle Verification**: Multi-step verification ensuring trainees legitimately own their submitted handles via unique token validation (+20 XP reward).

### 🧩 Daily Challenges & Training Materials
- **Daily Puzzle (لغز اليوم)**: Daily algorithm & math trivia awarding bonus community XP (+15 XP) with server-side validation.
- **Topic Roadmaps**: Structured curriculum sheets covering STL, Two Pointers, Prefix Sums, Binary Search, and Graph Theory (BFS/DFS).

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router, Server & Client Components)
- **Language**: [TypeScript](https://www.typescriptlang.org/) (Strict mode)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) with PostCSS & Tailwind Animate
- **Database & ORM**: [PostgreSQL](https://www.postgresql.org/) via [Prisma ORM](https://www.prisma.io/) (with in-memory resilience)
- **Authentication**: [NextAuth.js](https://next-auth.js.org/) (Credentials Provider with JWT session strategy)
- **State & Theme**: React Context (`CodeforcesThemeContext`)
- **Icons & Graphics**: [Lucide React](https://lucide.dev/) + Custom SVG Vector Assets (`AswanEmblem.tsx`)

---

## 📁 Project Structure

```text
├── prisma/
│   ├── schema.prisma             # Database schema (User, Squad, Sheet, Submission, XP, etc.)
│   └── seed.ts                   # Initial database seeds for roles & demo groups
├── public/
│   └── images/
│       ├── 221.png               # High-resolution community emblem (512x512)
│       └── 221.svg               # Vector source emblem
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx    # Codeforces-styled authentication & demo login
│   │   │   ├── register/page.tsx # New trainee account creation
│   │   │   └── enter/page.tsx    # Codeforces 'Enter' alias
│   │   ├── (dashboard)/
│   │   │   ├── admin/            # Community Settings & Admin Hub
│   │   │   ├── trainee/          # Trainee performance dashboard
│   │   │   └── settings/         # Profile & Codeforces handle verification
│   │   ├── api/                  # RESTful API route handlers
│   │   │   ├── attendance/       # Session presence & XP commits
│   │   │   ├── auth/             # NextAuth endpoints & registration
│   │   │   ├── handles/          # CF handle verification & instant sync
│   │   │   ├── puzzle/           # Daily algorithm challenge engine
│   │   │   └── sheets/           # Problem sheets & task progress
│   │   ├── scoreboard/page.tsx   # Scoreboard redirect to unified standings
│   │   ├── layout.tsx            # Global app layout & font configurations
│   │   └── page.tsx              # Platform home view (CodeforcesApp)
│   ├── components/
│   │   ├── codeforces/           # Authentic Codeforces layout & navigation
│   │   │   ├── CodeforcesApp.tsx
│   │   │   ├── CodeforcesBarsLogo.tsx
│   │   │   ├── CodeforcesNavbar.tsx
│   │   │   ├── CodeforcesSidebar.tsx
│   │   │   └── CodeforcesFooter.tsx
│   │   ├── common/
│   │   │   └── AswanEmblem.tsx   # Vector Egyptian temple & Nile sailboat logo
│   │   ├── dashboard/            # Admin & trainee UI components
│   │   │   ├── AdminDashboardTabs.tsx
│   │   │   ├── AdminAnnouncementsManager.tsx
│   │   │   ├── AdminCodeforcesSheetsManager.tsx
│   │   │   ├── AdminLearningHubManager.tsx
│   │   │   ├── AdminTrainingRoomsManager.tsx
│   │   │   ├── UsersTable.tsx
│   │   │   └── SquadsTable.tsx
│   │   ├── master-plan/          # Attendance manager, scoreboard & daily puzzle
│   │   └── ui/                   # Reusable UI primitives (Button, Card, Input, etc.)
│   ├── context/                  # Theme Context providers
│   └── lib/                      # Utilities, Codeforces API client & Prisma instance
└── package.json
```

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js `18.x` or higher (`20+` recommended)
- PostgreSQL database (Local or hosted)

### 2. Installation
```bash
git clone https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform.git
cd ICPC-AAST-Aswan-community-platform
bun install
```

### 3. Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Ensure the following variables are defined:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/icpc_aast?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-generated-nextauth-secret-key"
CRON_SECRET="your-cron-security-token"
RESEND_API_KEY="re_xxxxxxxxx"
EMAIL_FROM="ICPC AAST Aswan <noreply@example.com>"
```

### 4. Database Setup & Seeding
```bash
npx prisma migrate deploy
npm run db:seed
```

### 5. Running the Application
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 6. Validation and deployment
The repository CI workflow runs the same checks used before deployment:

```bash
bun run db:validate
bun run typecheck
bun run lint
bun run test
bun run test:rules
bun run build
```

For production schema changes, apply committed migrations with `npx prisma migrate deploy`.
Do not use `prisma migrate reset` against a shared or production database.

### Production data cleanup

To start with a clean production dataset while preserving administrator accounts and
the schema, first create a Neon backup/branch, review `scripts/clean-production.sql`,
then run it against the `production` branch:

```bash
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f scripts/clean-production.sql
```

This removes non-admin users, squads, submissions, XP, attendance, sessions, puzzles,
materials, rooms, announcements, and related records. It does not drop tables or run
`prisma migrate reset`.

---

## 👤 Account setup

The seed creates only the administrator configured by `ADMIN_NAME`, `ADMIN_EMAIL`, and
`ADMIN_PASSWORD`. Trainees register and log in with a unique username and password.
Email delivery is not required for account access; Codeforces handles can be linked
later from Settings.
| **Trainee (Accelerated)** | `mona_cp` / `trainee2@icpc-aast.com` | `Password123!` | Level 0.5 Trainee in Room 102 tracking solves and attendance |

---

## 📜 Community & License

Built with pride on the banks of the Nile by and for the **ICPC AAST Aswan Community**.  
All rights reserved. Designed for competitive programming excellence.
