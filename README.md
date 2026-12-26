# ICPC AAST Aswan Community Platform

<p align="center">
  <img src="public/images/221.png" alt="ICPC AAST Aswan emblem" width="120" />
</p>

Open training platform for a competitive-programming community: staff run the training side
(problem sheets, lab attendance, materials, daily puzzle, announcements) and members track their
progress on a shared XP scoreboard. **Codeforces is the judge** — every solve and rating displayed
here is read from Codeforces' own API. The platform never executes code and never invents a result:
an account with no Codeforces rating shows no rating.

## What it does

- **Accounts and five roles** — `ADMIN`, `SCIENTIFIC`, `TRAINING`, `OPERATION`, `TRAINEE`. Staff
  powers come from one capability map (`src/lib/roles.ts`), so each role only sees its own tools.
- **Codeforces handle linking with verification**, then automatic tracking of accepted submissions
  for the problems on the sheets. A nightly job refreshes solves; a member can also sync on demand.
- **Problem sheets** per level, created from a Codeforces problem-list link (including the
  community's private group contests through the signed Codeforces API).
- **Lab attendance** with XP for sessions and bootcamps.
- **XP scoreboard** with podium, level filters, search and pagination — ranked purely on earned XP.
- **Daily puzzle**, learning materials with MCQ practice, announcements with `@mentions`, and a
  notification bell for new sheets, puzzles and materials.
- **Public member profiles** with a cropable photo and cover, community title and name colour.

## Stack

| | |
| --- | --- |
| Framework | Next.js 14 (App Router), TypeScript |
| Data | PostgreSQL + Prisma |
| Auth | NextAuth v4, credentials provider, JWT sessions |
| Styling | Tailwind CSS + shadcn/ui primitives |
| Uploads | Vercel Blob (profile images) |
| External API | Codeforces API (`user.status`, `user.info`, signed `contest.status`) |
| Scheduled work | one Vercel cron: `/api/cron/fetch-solves` |

## Use it for your own community

Every community runs its own copy, with its own name, logo, colour and database.
[SETUP.md](SETUP.md) goes through it step by step; the branding is one file,
`src/config/community.ts`.

## Quick start

Requires Node.js 18.17 or newer and a Postgres database.

```bash
git clone https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform.git
cd ICPC-AAST-Aswan-community-platform
npm install               # or `bun install` — bun.lock is the committed lockfile
cp .env.example .env        # fill in database, auth secret, Codeforces key + secret
npx prisma migrate deploy
npm run db:seed             # creates the one admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                 # http://localhost:3000
```

`.env.example` documents every variable. Trainees simply register at `/register`; no email delivery
is involved.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js development, production build, serve the build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | `next lint` |
| `npm test` | `scripts/test-codebase.ts` — logic suites: Codeforces client and signing, auth checks, role capabilities, squad-level scoping, sync budget and paging, attendance chunks, standings pager, mentions and notifications |
| `RUN_DB_INTEGRATION=1 npm test` | adds the suites that write to the database (and clean up after) |
| `npm run db:validate` / `db:studio` | Prisma schema check / browse data |
| `npm run db:migrate:deploy` | apply committed migrations |

`.github/workflows/ci.yml` installs with Bun and runs `prisma validate`, typecheck, lint, test and
build on every push to `main` and on every pull request.

## Layout

```text
prisma/            schema, migrations, seed
public/images/     emblem assets
scripts/           test suite and database helpers
src/app/           App Router pages and API route handlers
src/components/    ui primitives, data-display, dashboard cards, scoreboard, Codeforces layout
src/lib/           Codeforces client, XP engine, roles, squad level, server time
src/types/         shared types
```

Deployed on Vercel (`vercel.json` holds the single nightly cron). User-visible clocks are the
training-lab clock — Cairo civil time, UTC+2 in winter and UTC+3 while Egypt's daylight saving is
on. Contribution conventions are listed in `AGENTS.md`.

## License

[MIT](LICENSE) — use it, fork it, build on it. The ICPC name and this community's emblem belong to
their respective owners, so keep them out of any fork you publish.
