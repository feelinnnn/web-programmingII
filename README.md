# CookCult

A cooking-community and culinary-learning web platform. CookCult combines a social feed, a structured lesson system, a badge/achievement ecosystem, and two-factor authentication — all in one place for home cooks and culinary learners.

> Community feed · Structured lessons · Badge ecosystem · Email-OTP (2FA) + Google OAuth

---

## Features

- **Community feed** — posts, likes, comments, hashtags, bookmarks, and follows.
- **Culinary lessons** — lessons → chapters → progress tracking.
- **Badge ecosystem** — self-declared, evidence-backed, expert-certified, and lesson badges.
- **Authentication** — Email/OTP (2FA) **and** Google OAuth (NextAuth).
- **User profiles** — followers/following, stats, social links, badge showcase.
- **Admin panel** — badge management, verification queue.
- **API documentation** — interactive Swagger UI.
- **Image uploads** — Cloudinary.

---

## Tech Stack

| Area | Technology |
|------|------------|
| Framework | [Next.js 16](https://nextjs.org) (App Router, `app/` directory) |
| Language | TypeScript 5 (strict) |
| UI | React 19, Tailwind CSS v4 + CSS Modules (`.module.css` / `.css` per component) |
| Database | MongoDB Atlas via Mongoose |
| Auth | NextAuth (Google OAuth) **and** custom JWT + email-OTP |
| Uploads | Cloudinary |
| Email | Nodemailer (Gmail SMTP) |
| API docs | Swagger UI React + `swagger.yaml` (OpenAPI 3.0) |
| Deploy | Docker (multi-stage) + Docker Compose |

---

## Prerequisites

- **Node.js 20+** (recommended: 20 LTS)
- **npm**
- A **MongoDB Atlas** cluster (or a local MongoDB instance)
- For Google sign-in: a Google Cloud **OAuth 2.0 Client ID**
- For email OTP: a Gmail account with an **App Password**

---

## Getting Started

### 1. Clone & install

```bash
git clone <repo-url>
cd web-cookcult
npm install
```

### 2. Environment variables

Copy the example file and fill in real values:

```bash
cp .env.example .env.local
```

See [`.env.example`](./.env.example) for a full list with descriptions of each variable.

### 3. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> `npm run dev` runs `next dev --webpack` (webpack is forced, not Turbopack).

The root page redirects: **logged-in → `/community`**, otherwise **`/auth-app/register`**.

---

## Authentication (2FA + Google)

CookCult has **two auth mechanisms** that work side by side:

| Method | Flow | Session / token |
|--------|------|-----------------|
| **Google OAuth** | NextAuth `GoogleProvider` | `useSession()` / `getToken()`, user id on `session.user.id` |
| **Email + OTP (2FA)** | register/login-step1 → verify OTP → JWT | raw JWT in `localStorage.token`, sent as `Authorization: Bearer <token>` |

- **`lib/useauth.ts` → `useUserId()`** resolves the current user id from either source (Google session first, then the localStorage JWT).
- Server routes do the same in `getUserId()` (see `app/api/profile/route.ts`) and `isAdmin()` (see `lib/admin.ts`): check the `Bearer` token first, then fall back to NextAuth `getToken()`.
- **Admin**: `admin@cookcult.com` is a hardcoded admin bypass (enforced in `lib/admin.ts` and `app/api/profile/route.ts`). Any admin is redirected to `/admin/panel`.

### Register / login flow

1. `POST /api/auth/register` → validates and emails a 6-digit OTP.
2. `POST /api/auth/verify-register` → confirms OTP and creates the account.
3. `POST /api/auth/login-step1` → validates email/password, emails an OTP.
4. `POST /api/auth/login-step2` → confirms OTP and returns a JWT.

---

## API Documentation (Swagger)

Interactive docs are served from `swagger.yaml` (OpenAPI 3.0) via Swagger UI.

1. Start the dev server.
2. Open **`http://localhost:3000/api-docs`** (Docker: `http://localhost:4200/api-docs`).
3. Expand any endpoint → **Try it out** → **Execute**.

For authenticated routes, click **Authorize** and paste a `Bearer <token>` (grab the JWT from `localStorage.token` after logging in). The UI auto-points `servers.url` to your current origin so requests hit your running server.

Edit [`swagger.yaml`](./swagger.yaml) to add/update endpoint docs — the page reads it from disk at request time.

---

## Project Structure

```
app/
  (auth)/auth-app/          # login, register, forgot/reset-password, verify-otp pages
  (main)/                   # authenticated app (wrapped by app/(main)/layout.tsx + Navbar)
    community/  all_lesson/  lesson_main/  lesson_page/
    profile/    user-profile/  bookmark/  badge-status/  evidence/
    admin/panel/
  api/                      # ALL backend route handlers (App Router route.ts)
  api-docs/                 # Swagger UI page
  components/               # shared React components
  layout.tsx                # root layout (fonts, SessionProvider)
  page.tsx                  # root redirect shim
  provider.tsx              # client SessionProvider wrapper
lib/                        # mongodb, useauth, validation, admin helpers
models/                     # Mongoose models (one per file)
services/                   # emailservice.ts (Nodemailer OTP sender)
scripts/                    # seed/utility scripts
swagger.yaml                # OpenAPI spec for the API
deploy/                     # deployment assets, split by target
  local/                    # local dev: Dockerfile.dev + docker-compose.yml
  ssh/                      # server deploy: Dockerfile + docker-compose.yml + deploy.py
```

Path alias: **`@/*`** maps to the repo root (`@/lib/...`, `@/models/...`, `@/services/...`).

---

## Data Models (Mongo collections)

| Collection | Model |
|-----------|-------|
| `users` | `User` |
| `posts` | `Post` |
| `comments` | `Comment` |
| `likes` | `Like` |
| `follows` | `Follow` |
| `bookmarks` | `Bookmark` |
| `lessons` | `Lesson` |
| `chapters` | `Chapter` |
| `progress` | `Progress` |
| `badges` | `Badge` |
| `userbadges` | `UserBadge` |
| `user_stats` | `User_stat` |
| `temp_auths` | `Temp_auth` |
| *(evidence)* | `Evidence`, `EvidenceRequirement` |

---

## Scripts

```bash
npm run dev      # next dev --webpack  (forces webpack, not Turbopack)
npm run build    # next build
npm run start    # next start
npm run lint     # eslint
```

Type-check without emitting:

```bash
npx tsc --noEmit
```

---

## Deployment

Deployment assets are split under `deploy/` by target. Both Compose files set `build.context: ../..` (project root) and read `env_file: ../../.env.local`, so run them with `-f <path>` from anywhere.

### Local (dev) — Docker with hot reload

```bash
docker compose -f deploy/local/docker-compose.yml up
```

- Uses `Dockerfile.dev` + volume mounts → hot reload.
- Maps to **http://localhost:4200**.

### Production (SSH server)

The server image is a **multi-stage build** (`deps → builder → runner`) that runs `npm start`.

#### One-command deploy (via `deploy.py`)

```bash
python deploy/ssh/deploy.py
```

`deploy.py` does the following automatically:

1. Archives the project (excludes `node_modules`, `.next`, `.git`, and `deploy/local`).
2. Uploads the archive to the server over SSH/SFTP.
3. Extracts it to `~/cookcult`.
4. Copies `.env.docker` → `.env` and `.env.local` on the server.
5. Runs `docker compose -f deploy/ssh/docker-compose.yml up -d --build`.

> **Before deploying**, make sure `.env.docker` contains the **real production values** — it is what gets copied to the server.

#### Manual deploy

```bash
# 1. Build & push the project to the server (scp/rsync/git), then on the server:
cd ~/cookcult
cp .env.docker .env
cp .env.docker .env.local
docker compose -f deploy/ssh/docker-compose.yml up -d --build
```

The production container binds **http://localhost:4200** (map a reverse proxy / TLS in front of it in a real environment).

---

## Security Notes

- **Never commit real secrets.** `.env.local` and `.env.docker` are gitignored via `.env*`. Only `.env.example` (placeholders) is committed.
- `deploy/ssh/deploy.py` currently contains **hardcoded SSH credentials**. Treat it as sensitive — move the host/username/password to environment variables before publishing the repo.
- Do not paste `MONGODB_URI`, `JWT_SECRET`, `MAIL_USER`/`MAIL_PASS`, `GOOGLE_CLIENT_ID`/`SECRET`, `NEXTAUTH_SECRET`, or `CLOUDINARY_*` values into code, logs, or docs.

---

## License

*Add your license here.*
