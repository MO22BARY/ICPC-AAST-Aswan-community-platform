# ICPC AAST Aswan Community Platform

One website for a competitive-programming community. Coaches run the training on it, and members
follow their own progress.

**[Open the website](https://icpc-aast-aswan-community.vercel.app)** ·
**[Watch the video](https://icpc-aast-aswan-community.vercel.app/videos/platform-tour-en.mp4)** ·
**[Run your own copy](SETUP.md)**

<p align="center">
  <a href="https://icpc-aast-aswan-community.vercel.app/videos/platform-tour-en.mp4">
    <img src="public/images/platform-tour-poster.jpg" alt="Watch the platform tour: 2 minutes 14 seconds, in English" width="800" />
  </a>
</p>

<p align="center">Click the picture to watch the tour (2:14, English). The last part shows how to make your own copy.<br />The members and scores in it are samples.</p>

## How it works

1. **A coach posts a sheet.** A sheet is a list of problems that fits your level.
2. **You solve the problems on [Codeforces](https://codeforces.com)**, as you normally would.
3. **The platform finds your solves** and ticks them off. It checks every night, and you can press
   **Sync solved problems** in Settings at any time.
4. **You earn points (XP)** and move up the scoreboard.

Codeforces is the only judge. Every solve and rating shown here comes from Codeforces, and nothing
is made up: if you have no rating there, you see no rating here.

## What you can do

| As a member | As a coach |
| --- | --- |
| Solve the sheets for your level | Make a sheet by pasting a Codeforces link |
| See your rank on the scoreboard | Take attendance |
| Follow your progress and collect badges | See everyone's progress in one place |
| Read the weekly materials and watch the recordings | Share materials and recordings |
| Solve the daily puzzle | Write the daily puzzle |
| Challenge a teammate to a duel | Post announcements |
| Play in the Champions League, our own tournament | Run the Champions League |

Staff have four roles: Admin, Scientific, Training and Operation. Each role sees only its own tools.

## Join as a member

1. Register at [/register](https://icpc-aast-aswan-community.vercel.app/register).
2. Link your Codeforces account. You prove it is yours by sending one small test submission.
3. Wait for a coach to add you to a training group. Your sheets appear then, and you can start
   solving.

## Run it on your computer

You need [Node.js](https://nodejs.org) 18.17 or newer, [Bun](https://bun.sh) and a PostgreSQL
database.

**1. Get the code**

```bash
git clone https://github.com/MO22BARY/ICPC-AAST-Aswan-community-platform.git
cd ICPC-AAST-Aswan-community-platform
bun install
```

**2. Add your settings**

```bash
cp .env.example .env
```

Open `.env` and fill it in. The file explains every value. Never commit it.

**3. Prepare the database and start**

```bash
npx prisma migrate deploy   # creates the tables
bun run db:seed             # creates the first admin
bun run dev
```

Open <http://localhost:3000> and sign in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` you put in
`.env`.

Want this for your own community, with your name, logo and colours? Follow [SETUP.md](SETUP.md).

## For developers

Built with Next.js 15, TypeScript, PostgreSQL with Prisma, NextAuth and Tailwind CSS. It runs on
Vercel.

| Command | What it does |
| --- | --- |
| `bun run dev` | Starts the site on your computer |
| `bun run typecheck` | Checks the types |
| `bun run lint` | Checks the code style |
| `bun run test` | Runs the tests |
| `scripts/hemostat/compare.sh BASE HEAD OUT` | Records traffic on one build and replays it on another with [Hemostat](https://github.com/MO22BARY/hemostat). GitHub runs it on every pull request |
| `bun run build` | Builds the site for production |
| `bun run db:studio` | Opens the database in your browser |

| Folder | What is inside |
| --- | --- |
| `src/app` | Pages and API routes |
| `src/components` | The parts the pages are made of |
| `src/lib` | The rules: XP, roles, duels, Codeforces |
| `src/config/community.ts` | The community's name, logo, colour and links |
| `prisma` | The database tables and their history |
| `public` | Pictures, sounds and the video |

Before you change the code, read [AGENTS.md](AGENTS.md). It lists the rules this project follows.
GitHub runs all the checks on every pull request.

## License

[MIT](LICENSE): use it, change it, build on it. The ICPC name and this community's emblem belong to
their owners, so keep them, and the tour video that shows them, out of any copy you publish.

The cup's music is Handel's *Zadok the Priest* by St Matthew's Concert Choir, conducted by Damien Giromella
([recording](https://archive.org/details/QueenElizabethIIDiamondJubileeCoronationConcert),
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), shortened). The cup is a student tournament and has
no connection with UEFA.
