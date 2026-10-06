# ICPC AAST Aswan Community Platform

<p align="center">
  <img src="/images/221.png" alt="ICPC AAST Aswan Logo" width="130" height="130" />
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

The **ICPC AAST Aswan Community Platform** is a specialized competitive programming training hub built for the Arab Academy for Science, Technology, and Maritime Transport (AASTMT) Aswan Campus. 

Engineered with the authentic aesthetic and workflow of **Codeforces**, the platform unifies training cohorts (**Beginners / Level 0**, **Level 0.5 Accelerated**, and **Intermediate / Level 1**), automated problem verification, in-person lab session attendance, and an XP-based community leaderboard.

---

## ✨ Key Features

### 🏛️ Authentic Codeforces Interface & Navigation
- **Pixel-Accurate Codeforces Theme**: Classic CF Light mode and Dark mode with smooth 350ms fade transitions.
- **Unified Navigation Strip**: Consistent header tabs across all views (`HOME`, `SCOREBOARD`, `COMMUNITY SETTINGS`, `ATTENDANCE`, `DAILY PUZZLE`, `SETTINGS`).
- **Live Server Clock & UTC Indicators**: Codeforces-authentic status bar and multi-language controls.

### 🏆 Community Scoreboard (XP-Ranked)
- **Pure Merit Progression**: Trainees are ranked strictly by total XP earned through sheet problem solves, lab attendance, daily puzzles, and contest participation.
- **Cohort Categorization**: Real-time filtering by training group (Beginners in Room 101, Accelerated in Room 102, Intermediate in Room 201).
- **Podium Showcase**: Top 3 trainee spotlight featuring total XP and verified Codeforces rank tiers.

### 🛡️ Admin Control Center (`/admin`)
- **Cohort & Lab Management**: Assign and transition trainees between physical training labs and curriculum levels.
- **Session Attendance & XP Engine**: Record in-person lab presence and award automated XP (+30 XP present, +5 XP active participation).
- **Curriculum & Sheet Creation**: Create and assign problem sets with auto-detected Codeforces URLs.
- **Member Directory**: Manage user roles (Admin vs. Trainee), view verified CF handles, and perform secure password resets.

### ⚡ Automated Codeforces Integration
- **Live Submission Sync**: Automatic synchronization of accepted (`AC`) problem submissions directly from Codeforces API.
- **Instant On-Link Syncing**: When a trainee links their Codeforces handle, their past solves populate in seconds without waiting for daily cron runs.
- **Anti-Impersonation Handle Verification**: Multi-step verification ensuring trainees legitimately own their submitted handles via unique token validation.

### 🧩 Daily Challenges & Training Materials
- **Daily Puzzle (لغز اليوم)**: Daily algorithm & math trivia awarding bonus community XP with tamper-proof server-side validation.
- **Topic Roadmaps**: Structured curriculum sheets covering STL, Two Pointers, Prefix Sums, Binary Search, and Graph Theory (BFS/DFS).

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router, Server & Client Components)
- **Language**: [TypeScript](https://www.typescriptlang.org/) (Strict mode)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) with PostCSS & Tailwind Animate
- **Database & ORM**: [PostgreSQL](https://www.postgresql.org/) via [Prisma ORM](https://www.prisma.io/)
- **Authentication**: [NextAuth.js](https://next-auth.js.org/) (Credentials Provider with JWT session strategy)
- **State & Theme**: React Context (`CodeforcesThemeContext`, `WorkspaceContext`)
- **Icons & Graphics**: [Lucide React](https://lucide.dev/) + Custom SVG Vector Assets (`AswanEmblem.tsx`)
- **Hosting**: Vercel Serverless

---

## 📁 Project Structure

```text
├── prisma/
│   ├── schema.prisma             # Database schema (User, Squad, Submission, XP, etc.)
│   ├── seed.ts                   # Initial database seeds for roles & demo groups
│   └── migrations/               # Prisma migration history
├── public/
│   └── images/
│       ├── 221.png               # High-resolution community emblem
│       └── 221.svg               # Vector source emblem
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx    # Codeforces-styled authentication & demo login
│   │   │   └── register/page.tsx # New trainee account creation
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
│   │   ├── scoreboard/page.tsx   # Public community standings page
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
│   │   ├── master-plan/          # Attendance manager, scoreboard & daily puzzle
│   │   ├── scoreboard/           # Public scoreboard client
│   │   └── ui/                   # Reusable UI primitives (Button, Card, Input, etc.)
│   ├── context/                  # Theme & Workspace React Context providers
│   └── lib/                      # Utilities, Codeforces API client & Prisma instance
└── package.json
```

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js `18.x` or higher (Node `20+` recommended)
- PostgreSQL database (Local or hosted, e.g., Neon / Supabase)

### 2. Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform.git
cd ICPC-AAST-Aswan-community-platform
npm install
```

### 3. Environment Variables
Copy `.env.example` to `.env` and configure your credentials:
```bash
cp .env.example .env
```

Ensure the following variables are defined:
```env
DATABASE_URL="postgresql://user:password@localhost:5432/icpc_aast?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="your-generated-nextauth-secret-key"
CRON_SECRET="your-cron-security-token"
```

### 4. Database Setup & Seeding
Apply database migrations and populate default community cohorts:
```bash
npx prisma migrate deploy
npm run db:seed
```

### 5. Running the Application
Start the development server:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 👤 Demo Accounts

The seed script creates the following pre-configured accounts:

| Role | Identifier / Email | Password | Access Level |
|---|---|---|---|
| **Admin** | `admin` / `admin@icpc-aast.com` | `Password123!` | Full control of users, attendance, cohorts, and sheets |
| **Trainee (Intermediate)** | `tourist` / `trainee1@icpc-aast.com` | `Password123!` | Level 1 Trainee with linked Codeforces handle |
| **Trainee (Accelerated)** | `mona_cp` / `trainee2@icpc-aast.com` | `Password123!` | Level 0.5 Trainee tracking solves and attendance |

---

## 📜 Community & License

Built with pride on the banks of the Nile by and for the **ICPC AAST Aswan Community**.  
All rights reserved. Designed for competitive programming excellence.
