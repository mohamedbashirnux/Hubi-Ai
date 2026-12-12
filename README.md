# Hubi

**Hubi** lets people upload an image and find out how likely it is to be AI-generated.
It is built for journalists, fact-checkers and anyone who wants to check an image before sharing it.

Stack: Next.js 16 (App Router, TypeScript, Tailwind CSS 4), shadcn/ui, PostgreSQL + Prisma, Auth.js v5, Sightengine (AI detection).

> This README covers **local development only**. Hosting (VPS, nginx, pm2) comes later.

---

## 1. Requirements

- **Node.js 20+** (check with `node -v`)
- **PostgreSQL 15+** installed on your computer

### Install PostgreSQL (Windows)

1. Download the installer from <https://www.postgresql.org/download/windows/> (EDB installer).
2. Run it. Keep the default port **5432** and **write down the password** you set for the `postgres` user.
3. You can skip Stack Builder at the end.
4. Optional: add `C:\Program Files\PostgreSQL\<version>\bin` to your PATH so the `psql` command works.

(macOS: `brew install postgresql@16 && brew services start postgresql@16`. Linux: `sudo apt install postgresql`.)

### Create the database

Open **SQL Shell (psql)** from the Start menu (or a terminal with `psql -U postgres`), then run:

```sql
CREATE DATABASE hubi;
```

You can also use **pgAdmin** (installed with PostgreSQL): right-click *Databases* → *Create* → *Database* → name it `hubi`.

## 2. Environment variables

Copy the example file and fill it in:

```bash
cp .env.example .env
```

Minimum for local testing:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/hubi?schema=public
AUTH_SECRET=        # run: npx auth secret   (or any long random string)
AUTH_URL=http://localhost:3000
APP_URL=http://localhost:3000

DETECTOR=sightengine   # or "mock" to test without keys (fake scores)
SIGHTENGINE_API_USER=
SIGHTENGINE_API_SECRET=

SEED_ADMIN_EMAIL=admin@hubi.local
SEED_ADMIN_PASSWORD=change-me-123
```

Every other variable has a sensible default (see `.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `DAILY_CHECK_LIMIT` | 10 | New checks per user per day (saved results are free) |
| `MAX_UPLOAD_MB` | 10 | Max image size |
| `DAY_START_UTC_OFFSET_HOURS` | 3 | When "today" starts for limits (Somalia = UTC+3) |
| `VERDICT_AI_THRESHOLD` / `VERDICT_REAL_THRESHOLD` | 0.7 / 0.3 | Score ≥ 0.7 → likely AI, ≤ 0.3 → likely real, between → uncertain |
| `UPLOAD_DIR` | `uploads` | Folder for uploaded images (git-ignored) |
| `DETECTOR_COST_PER_CHECK` | 0.01 | Used for the admin cost estimate |
| `RATE_LIMIT_LOGIN` / `RATE_LIMIT_UPLOAD` / `RATE_LIMIT_WINDOW_SECONDS` | 10 / 20 / 600 | Rate limits |

### Google login (optional)

1. Go to <https://console.cloud.google.com/> → *APIs & Services* → *Credentials* → *Create credentials* → *OAuth client ID* → *Web application*.
2. **Authorized redirect URI**: `http://localhost:3000/api/auth/callback/google`
3. Put the client ID and secret in `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

If these are empty, the Google button is simply hidden.

## 3. Install, migrate, seed, run

```bash
npm install            # also runs "prisma generate"
npm run db:migrate     # creates the tables (asks for a migration name the first time, e.g. "init")
npm run db:seed        # creates the ADMIN user from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD
npm run dev            # http://localhost:3000
```

Log in with the admin account to see `/admin`. `npm run db:studio` opens a database browser.

## 4. AI detection (Sightengine)

Hubi doesn't have its own AI model. It sends each new image to [Sightengine](https://sightengine.com), which returns a score from 0 to 1.

1. Create a free account at <https://sightengine.com> and copy the **API user** and **API secret** from the dashboard.
2. Put them in `.env` as `SIGHTENGINE_API_USER` and `SIGHTENGINE_API_SECRET`, and set `DETECTOR=sightengine`.
3. Restart `npm run dev`.

Good to know:

- The image file itself is uploaded, so it works on localhost without a tunnel.
- One check uses **5 operations**. The free plan has 2,000 operations a month, at most 500 a day: about **400 checks a month, 100 a day, shared by all users**. Sightengine describes the free plan as being for testing and personal use, and paid plans for production.
- `DETECTOR=mock` makes up scores without calling anything. Those results are labelled "Test result", and are checked again for real the next time the same image is uploaded in real mode.
- If a check fails, the reason is printed in the terminal on a line starting with `[detector]`.

The integration is one file, `lib/detector.ts`.

## 5. How detection works

1. The server validates the **real** file type from the file's magic bytes (JPG/PNG/WEBP only, max 10 MB). The extension is ignored.
2. It computes the **SHA-256** hash of the image.
3. If that hash is already in `ImageCheck`, the saved result is returned: no API call, no cost, and it does not count toward the daily limit.
4. Otherwise it checks the user's daily limit, sends the image to the detector, saves the file as `uploads/<hash>.<ext>`, and stores the result.
5. Every check is recorded in `UserCheck`, which drives history and limits. `fromCache` marks the free ones.

Pasted image URLs are downloaded on the server. Downloads are limited by size and time, and private/internal addresses are blocked.

## 6. Project structure

```
app/
  page.tsx               landing page
  login/, register/      auth pages
  check/                 upload page (login required)
  r/[id]/                result page (shareable link)
  history/               user's own checks
  admin/                 stats (role ADMIN)
  api/check/             POST upload/URL → detection
  api/image/[id]/        serves uploaded images
  api/auth/[...nextauth] Auth.js
  actions.ts             login/register/logout server actions
auth.ts                  Auth.js config (credentials + Google)
components/              page components
components/ui/           shadcn/ui components (add more with: npx shadcn@latest add <name>)
lib/                     config, prisma, detector (Sightengine), detection flow, rate limit, error messages
prisma/schema.prisma, seed.ts
```

## Notes

- **Share links**: `/r/<id>` can be opened by anyone with the link, so journalists can share results. It shows only the image and verdict, never who uploaded it. History is private to each user.
- **Rate limiting** is in memory. That's fine for local use and a single VPS process. Move it to Redis if you ever run several processes.
- Results are probabilities, not proof. The UI always says so.
