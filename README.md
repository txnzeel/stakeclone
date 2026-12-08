# Stakeclone (Verdant)

A **demo-only** online gaming platform, branded in the app as **Verdant**. Everything runs on
play-money `DEMO_CREDITS`. There are no real-money deposits, withdrawals, payment providers, crypto
wallets or cash-out paths, and none may be added. All games are original designs.

## Features

| Area | What it does |
|---|---|
| Accounts | Register (18+ date-of-birth check, terms), log in by email or username, httpOnly session cookies, profile and password changes, active-session list with sign-out per device |
| Wallet | Demo top-up and withdraw with per-request and daily caps (higher caps on VIP tiers), a full ledger with filters |
| Responsible gaming | Daily deposit, loss and wager limits, session reminders, 24h/72h/7d cool-off, 1-12 month self-exclusion |
| Casino | Eight original, server-settled games: Dice, Mines, Plinko, Limbo, Crash, Roulette, Blackjack, Slots. Each has a four-step how-to-play walkthrough (rules, a worked example round, odds and house edge, fair play) |
| Provably fair | HMAC-SHA256 seeds (server seed hash shown up front, client seed and nonce), seed rotation, a public verifier, and a "verify this round" link from history |
| Sportsbook (mock) | Fictional leagues and teams, generated fixtures and live scores, singles and accumulators, auto-settlement |
| Community | VIP tiers and progress, weekly and all-time leaderboards, achievements, notifications |
| Admin (`/admin`) | Overview, user search and detail, account status and balance adjustments, game enable/limits, transactions, sports settlement, promo banners, audit log |

Every outcome and balance change is computed on the server from `@stakeclone/game-engines`. The
client only displays results. Every state-changing admin action is written to the audit log.

### House edge

| Game | Return to player | House edge |
|---|---|---|
| Dice, Limbo, Crash, Mines | 97% | 3% (`HOUSE_EDGE_BP` in `packages/game-engines/src/errors.ts`) |
| Plinko | 96.64-97.21% by table | 2.8-3.4% |
| Roulette (single zero) | 97.30% | 2.7% |
| Slots (Forest Reels) | 96.11% | 3.9% |
| Blackjack (6:5, no splits) | ~98.3% with basic strategy | ~1.7%, more with weaker play |

Each Dice, Limbo, Crash, Mines and Plinko round stores the edge it was played at (`params.edgeBp`).
Rounds from before the 3% change have no stored edge and were played at 1%; the verifier accepts
`edgeBp` (100 or 300) and links from game history fill it in, so older rounds still verify.

## Stack

| Workspace | Purpose | Tech |
|---|---|---|
| `apps/web` | Player and admin frontend | Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4 |
| `apps/api` | Backend API | NestJS 12 (ESM), Vitest |
| `packages/database` | Schema, migrations, client | Prisma ORM 7, PostgreSQL 18 |
| `packages/shared` | Shared DTOs, Zod 4 schemas, money and VIP helpers | TypeScript, Zod 4 |
| `packages/game-engines` | Pure, deterministic game logic | TypeScript, no I/O |
| `packages/ui` | Presentational React components | React 19 |
| Infra | Database, cache, rate limits | PostgreSQL 18 + Redis 7.4 (Docker Compose) |
| Tests | Unit, API e2e, browser e2e | Vitest, Supertest, Playwright (Chromium) |

## Development environment: WSL2

Development happens **inside WSL2 (Ubuntu)** in `~/stakeclone`. On the Windows host, Smart App Control
blocks unsigned native binaries that the toolchain needs (Next.js SWC, rolldown for Vite/Vitest,
oxlint, Playwright Firefox/WebKit). Linux binaries in WSL are not affected.

- Node.js 24 is installed per-user in `~/.local/node` (on `PATH` via `~/.profile` and `~/.bashrc`).
- Docker Desktop runs the containers. Ports are bound to `127.0.0.1` and are reachable from both WSL
  and Windows.
- From Windows, the project is at `\\wsl.localhost\Ubuntu\home\<your-wsl-user>\stakeclone`. Open it in
  VS Code with the WSL extension (`code .` from the WSL shell).
- Servers started in WSL (`localhost:3000`, `localhost:4000`) are reachable from Windows browsers.

## Getting started (in the WSL shell)

```bash
cd ~/stakeclone
npm ci
cp .env.example .env              # then set POSTGRES_PASSWORD and DATABASE_URL (same password)
npm run infra:up                  # PostgreSQL (5433) + Redis (6379) via Docker Compose
npm run build:packages            # shared, game-engines, database (runs prisma generate)
npm run db:migrate                # apply migrations
npm run dev:api                   # http://localhost:4000
npm run dev:web                   # http://localhost:3000
```

On first start the API seeds game configuration, promo banners and mock sports fixtures. Register an
account at <http://localhost:3000/register>; new accounts receive a demo welcome credit.

### Admin access

There is no way to become an admin through the API or UI. Grant the role from the command line; the
change is written to the audit log:

```bash
npm run admin:grant -- <username>
npm run admin:revoke -- <username>
```

## Scripts (repo root)

| Script | What it does |
|---|---|
| `npm run build:packages` | Build `shared`, `game-engines` and `database` (apps import the built output) |
| `npm run build` | Build every workspace |
| `npm run dev:api` / `npm run dev:web` | Start the API (4000) / web app (3000) in watch mode |
| `npm run infra:up` / `infra:down` | Start / stop PostgreSQL and Redis |
| `npm run db:generate` / `db:migrate` | Prisma client generation / development migrations |
| `npm run lint` | Lint every workspace (ESLint for web, oxlint for the API) |
| `npm test` | Unit tests in every workspace |
| `npm run test:e2e` | Playwright browser tests |
| `npm run health` | Check web, API, PostgreSQL and Redis |
| `npm run admin:grant` / `admin:revoke` | Change an account's admin role |

## Testing

Run `npm run health` first; the e2e suites need the whole stack.

| Suite | Command | Covers |
|---|---|---|
| Game engines | `npm test -w @stakeclone/game-engines` | Fixed-seed outcomes plus return-to-player and distribution checks |
| API unit | `npm test -w api` | Controller and service units |
| API e2e | `npm run test:e2e -w api` | Real `AppModule` over HTTP: 18+ check, terms, origin (CSRF) guard, register/logout/login, duplicate usernames, wallet caps and ledger, dice settlement, insufficient balance, mines start/reveal/cash-out, seed rotation and verification, admin 401/403 and audited balance adjustment |
| Browser e2e | `npm run test:e2e` | Demo notice, registration (including under-18 refusal), logout/login, wrong password, wallet top-up, anonymous "Log in to play", a dice round, admin guard in the UI and through the web proxy, plus service health |

Both e2e suites run against the database in `.env`. They create throwaway accounts named
`e2e_<random>` with `@example.test` emails and random passwords that are never printed, then mark
those accounts `CLOSED` so they drop off leaderboards. The API suite sets `DISABLE_JOBS=1` for its
in-process app. Playwright reuses running servers, or starts them itself if none are up.

## Health checks

| Check | How |
|---|---|
| All services | `npm run health` |
| Named services | `npm run health -- postgres redis` |
| Web | `GET http://localhost:3000/api/health` |
| API liveness | `GET http://localhost:4000/health/live` |
| API readiness (Postgres + Redis) | `GET http://localhost:4000/health` (503 if any dependency is down) |
| Containers | `docker compose ps` (Redis: `redis-cli ping`, Postgres: `pg_isready`) |

## Deploying to Render

`render.yaml` is a Render Blueprint for the whole stack:

Everything runs on Render's free plans, so no payment card is needed:

| Service | Type and plan | Notes |
|---|---|---|
| `verdant-play` | Web service, Free | The public site (`https://verdant-play.onrender.com`). Proxies `/v1` to the API |
| `verdant-play-api` | Web service, Free | Free services can't receive private-network traffic, so the API has a public URL. It refuses every request without the `PROXY_SECRET` key (403 `DIRECT_ACCESS`), which only the site's server adds (`apps/web/src/proxy.ts`). Health probes stay open. Migrations run in its build command |
| `verdant-db` | PostgreSQL 18, Free | Internal connections only. **Expires 30 days after creation** unless upgraded to a paid plan |
| `verdant-cache` | Key Value, Free | Internal only. Holds rate limits and short caches; losing it on restart is harmless |

1. In the Render Dashboard choose **New > Blueprint** and select this GitHub repository.
2. Review the services and plans, then create them. Render generates `PROXY_SECRET` and injects the
   database and cache URLs; no secrets live in the repository.
3. Open `https://verdant-play.onrender.com`. The API seeds game settings, banners and mock fixtures on
   first start. If Render assigned different URLs (name taken), set `API_ORIGIN` on the site and
   `WEB_ORIGIN` on the API to the real URLs, then redeploy the site.

Free web services sleep after 15 minutes idle; the first visit after that takes about a minute (both
the site and the API have to wake). Free services have no dashboard Shell, so `npm run admin:grant`
can't be run there; upgrade the API to a paid plan for a Shell, or run it from a machine allowed in the
database's IP allow list.

Pushes to `main` redeploy automatically. The web app reads `API_ORIGIN` at build time to set its proxy
target. Session cookies are `Secure` because `NODE_ENV=production`. State-changing requests must come
from an origin listed in `WEB_ORIGIN` or the site's own origin (checked against the proxy's
`X-Forwarded-Host`). `TRUST_PROXY_HOPS` (default 1) sets how many proxies the API trusts for client IPs.

## Claude Code setup

- `CLAUDE.md`: project overview and ground rules
- `.claude/rules/`: demo-only, security, code-style and testing rules
- `.claude/agents/`: lead-architect, frontend-engineer, backend-engineer, database-engineer,
  game-engine-developer, qa-engineer, security-reviewer, devops-engineer
- `.claude/skills/health-check`: diagnose the local stack

## Known issues

- **`docker` inside WSL**: until Docker Desktop's WSL integration is enabled for Ubuntu
  (Settings > Resources > WSL integration), use `docker.exe` from WSL. `npm run infra:up` needs the
  integration.
- **Playwright in WSL** needs Chromium's system libraries once: `sudo npx playwright install-deps chromium`.
  Without sudo, unpack them per-user and point the loader at them:
  ```bash
  A=~/.cache/user-apt; mkdir -p $A/lists/partial $A/cache/archives/partial
  O="-o Dir::State::Lists=$A/lists -o Dir::Cache=$A/cache -o Debug::NoLocking=1 -o APT::Sandbox::User=$(whoami)"
  apt-get $O update && (cd "$(mktemp -d)" && apt-get $O download libnspr4 libnss3 libasound2t64 \
    && for f in *.deb; do dpkg -x "$f" ~/.local/pw-libs; done)
  LD_LIBRARY_PATH=~/.local/pw-libs/usr/lib/x86_64-linux-gnu npm run test:e2e
  ```
- Only Chromium is configured in Playwright. Firefox and WebKit can be added for Linux/CI runs.
- **Plinko** updates the header balance as soon as the server responds, slightly before the ball
  animation lands.
- The API trusts one proxy hop (`trust proxy 1`) for client IPs, because the web app proxies `/v1`.
  On Render the API only serves requests carrying the site's `PROXY_SECRET` key. Locally, do not expose
  port 4000 to other machines: a client calling it directly could spoof `X-Forwarded-For` to sidestep
  per-IP rate limits.

## Rules

- No real money, ever. See `.claude/rules/demo-only.md`.
- No deployment and no remote repository creation without explicit approval.
- Never commit `.env` or print secrets.
