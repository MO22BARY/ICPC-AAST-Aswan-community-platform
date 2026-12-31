# Run your own copy

One copy is one community: your own site, your own database, your own admin. The free plans of
Vercel and Neon are enough to start. You need a GitHub account, and somebody comfortable with a
terminal for the first setup.

## 1. Make it yours

Fork the repository, then edit **`src/config/community.ts`**. That one file holds:

| Setting | What it changes |
| --- | --- |
| `name`, `shortName`, `fullName`, `motto` | every title, heading and card |
| `address` | **your site's address.** Leave ours here and Google will send your visitors to us |
| `searchTitle`, `description`, `keywords`, `aboutArabic` | what Google shows, and the Arabic line in the footer |
| `logo`, `winterLogo`, `iconPng`, `iconSvg`, `shareImage` | your pictures — put square files in `public/images/`. `shareImage` is the one WhatsApp shows beside a link |
| `brandColor` | links, buttons and highlights, for example `"violet"` or `"emerald"`, on the Classic and Dark themes; the winter themes keep their own colours |
| `season` | what the scoreboard calls this season and the one before it; pick the day between them in Settings |
| `channels` | the footer links; leave one out and it is not shown |
| `copyright`, `supportedBy` | the footer lines |
| `founderUsername` | **the username of your own admin** |

`founderUsername` matters most. That account alone hands out staff roles and resets other admins'
passwords, so change it before step 4. Letters, digits and `_` only, 3 to 30 characters.

Do not publish a copy with the Aswan emblem, and use the ICPC name only if your community may.

## 2. Create the services

1. **Database** — a project on [Neon](https://neon.tech). Copy the pooled and the direct address.
2. **Codeforces key** — from [codeforces.com/settings/api](https://codeforces.com/settings/api).
   To read problem sheets from a private group, use an account that is a member of that group.
3. **Pictures** — a public Blob store in your Vercel project, for profile photos.

## 3. Fill in the settings

Copy `.env.example` to `.env` and fill in every value. Make a different `NEXTAUTH_SECRET` and
`CRON_SECRET` for each community with `openssl rand -base64 32`, and never commit `.env`.

## 4. Prepare the database

```bash
bun install
npx prisma migrate deploy
bun run db:seed        # creates your admin under founderUsername
bun run dev            # http://localhost:3000
```

Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. If the seed prints a WARNING about
`founderUsername`, fix that before going further.

## 5. Put it online

Import your fork in Vercel, add the same variables from `.env` with `NEXTAUTH_URL` set to your
site's address, and deploy. Leave the three `ADMIN_` ones out: only the seed in step 4 reads them. In `vercel.json`, set `regions` to the Vercel region nearest your
database: `cle1` is for a Neon database in US East (Ohio).

To appear on Google, add the site to [Search Console](https://search.google.com/search-console) with
its HTML tag method, put the tag's code in `GOOGLE_SITE_VERIFICATION`, deploy again, press Verify,
and submit `sitemap.xml`. Delete `public/google83ed5b00b97fb263.html` from your copy: it proves the Aswan
site is ours.

## 6. First day

1. Members register at `/register` and link their Codeforces handle.
2. The founder gives staff their roles in Community Settings.
3. Staff make the training groups and put the members in them. Write `Level 1` or `Level 2` in a
   group's name: that is what decides which sheets its members see.
4. Staff add the first sheet and take the first attendance.
5. For a camp, an Admin or Operation account opens registration in Community Settings and shares the
   link shown there. Accepting a request puts the member in the camp group of that level.
   Sheets and materials made for the camp open to those groups on its first day, which an Admin sets
   under XP & Season.

## What is still the same in every copy

Clocks run on Cairo time (`src/lib/server-time.ts`), there are two training levels
(`src/lib/squad-level.ts`), and the winter themes and the Champions League keep their names.
Changing those means changing code.
