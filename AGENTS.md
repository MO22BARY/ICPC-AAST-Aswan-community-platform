# ICPC AAST Aswan Community Platform — project rules

A Next.js 15 (App Router) platform for a competitive-programming community: staff run the training
side (sheets, attendance, materials, daily puzzle, announcements) and **Codeforces is the judge** —
every solve and rating shown here is read from Codeforces' own API, never simulated.

## Commands

```bash
bun install
bun run dev                 # http://localhost:3000
bun run typecheck           # tsc --noEmit
bun run lint
bun run test                # scripts/test-codebase.ts
bun run build
bun run db:validate         # prisma validate
npx prisma migrate deploy   # never `migrate reset` against a shared database
```

## Rules this repo follows

- **Nothing is fabricated.** An unrated account shows no rating, and a number with no query behind
  it is not rendered. `scripts/test-codebase.ts` pins these rules and CI runs it.
- **One capability map.** Staff powers come from `src/lib/roles.ts` (`canManage(role, tool)`) plus
  the route guard in `src/middleware.ts` — never an inline role check inside a single route.
- **XP has one home.** Every award is written by `src/lib/xp-engine.ts` together with its
  `XpTransaction` ledger row, and UI copy only promises what that file actually pays.
- **The boards are kept, not recounted.** `src/lib/standings-cache.ts` holds the scoreboard and the
  duel standings; a route that changes XP, names, groups or duel results calls `refreshStandings()`.
- **Level scoping** for anything a trainee can see comes from `src/lib/squad-level.ts`; which sheets
  and materials are theirs, the camp's and the older ones, comes from `src/lib/training-scope.ts`.
- **Lab time is Cairo civil time** — UTC+2 in winter, UTC+3 while Egypt's daylight saving is on —
  formatted by `src/lib/server-time.ts`, never the viewer's browser timezone and never a hard-coded
  offset.
- **One community file.** The name, logo, brand colour, links and founder username live in
  `src/config/community.ts`, so another community can run its own copy (`SETUP.md`). Never write
  them by hand in a page.
- **Shared primitives.** `src/components/ui` (shadcn) and `src/components/data-display` hold the
  reusable pieces; pages compose them instead of re-styling tables, pills and banners.
- **Two CSS traps.** `src/app/globals.css` repaints any bare `<a>` in Codeforces link blue unless it
  carries `.cf-nav-tab`, and `Roundbox` ships `sm:p-7` that beats per-component padding.
- **Look and feel.** Codeforces parity in light and dark: `gray`/`zinc` surfaces, `sky`/`teal` for
  the brand, amber for accents, `Plus Jakarta Sans` for text and `JetBrains Mono` for handles,
  ratings, problem codes and clocks.
