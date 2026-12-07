# Hubi — Hubi in sawir AI yahay

**Hubi** ("check/verify" in Somali) lets people upload an image and find out whether it is AI-generated.
It is built for Somali people, journalists and fact-checkers. Somali is the default language, with English as the second.

Stack: Next.js 16 (App Router, TypeScript, Tailwind CSS 4), PostgreSQL + Prisma, Auth.js v5, Hive AI.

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

HIVE_API_KEY=your-hive-key
HIVE_MODE=v3        # or "mock" to test without a key (fake scores)

SEED_ADMIN_EMAIL=admin@hubi.local
SEED_ADMIN_PASSWORD=change-me-123
```

Every other variable has a sensible default (see `.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `DAILY_CHECK_LIMIT` | 10 | Hive checks per user per day (cached results are free) |
| `MAX_UPLOAD_MB` | 10 | Max image size |
| `DAY_START_UTC_OFFSET_HOURS` | 3 | When "today" starts for limits (Somalia = UTC+3) |
| `VERDICT_AI_THRESHOLD` / `VERDICT_REAL_THRESHOLD` | 0.7 / 0.3 | Score ≥ 0.7 → likely AI, ≤ 0.3 → likely real, between → uncertain |
| `UPLOAD_DIR` | `uploads` | Folder for uploaded images (git-ignored) |
| `HIVE_COST_PER_CALL` | 0.006 | Used for the admin cost estimate |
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

## 4. Hive API on localhost

Hive's servers **cannot reach `localhost`**, so Hubi never sends Hive a URL to your machine.
It **sends the image bytes directly** in the request, so no tunnel is needed.

`HIVE_MODE` decides the request format:

- **`v3`** (default): `POST https://api.thehive.ai/api/v3/hive/ai-generated-and-deepfake-content-detection`
  with `Authorization: Bearer <HIVE_API_KEY>` and a JSON body `{"input":[{"media_base64":"..."}]}`.
- **`v2`**: classic sync task API, multipart file upload (field `media`) with `Authorization: token <HIVE_API_KEY>`.
  Set `HIVE_API_URL=https://api.thehive.ai/api/v2/task/sync`.
- **`mock`**: no network call, deterministic fake scores. Use it to test the whole app before you have a key.

The response parser looks for the `ai_generated` score and generator classes (midjourney, flux, dalle, stablediffusion…) anywhere in the response, so it handles both the v2 and v3 response shapes.

**If Hive rejects the request** (you'll see `[hive] HTTP 4xx: ...` in the terminal running `npm run dev`), compare it with the request example in your Hive dashboard for your project. Then adjust `HIVE_MODE` / `HIVE_API_URL`, or the request body in `lib/hive.ts` → `detectWithHive`.

**Only if your Hive project accepts URLs only:** expose your local server with a free tunnel and send Hive a public URL:

```bash
# Cloudflare Tunnel (no account needed for quick tunnels)
cloudflared tunnel --url http://localhost:3000
# or ngrok
ngrok http 3000
```

The tunnel prints a public `https://...` address. Images are served at `<that-address>/api/image/<id>`.

## 5. How detection works

1. The server validates the **real** file type from the file's magic bytes (JPG/PNG/WEBP only, max 10 MB). The extension is ignored.
2. It computes the **SHA-256** hash of the image.
3. If that hash is already in `ImageCheck`, the saved result is returned: no Hive call, no cost, and it does not count toward the daily limit.
4. Otherwise it checks the user's daily limit, calls Hive, saves the file as `uploads/<hash>.<ext>`, and stores the result.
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
  actions.ts             login/register/logout/language server actions
auth.ts                  Auth.js config (credentials + Google)
lib/                     config, prisma, hive client, detection flow, rate limit, i18n
messages/so.json, en.json  all UI text
prisma/schema.prisma, seed.ts
```

## Notes

- **Share links**: `/r/<id>` can be opened by anyone with the link, so journalists can share results. It shows only the image and verdict, never who uploaded it. History is private to each user.
- **Rate limiting** is in memory. That's fine for local use and a single VPS process. Move it to Redis if you ever run several processes.
- Results are probabilities, not proof. The UI always says so.
