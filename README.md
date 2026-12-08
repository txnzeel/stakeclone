# Stakeclone

A **demo-only** online gaming platform. Everything runs on play-money `DEMO_CREDITS`. There are no
real-money payments, wallets or cash-outs, and the games are original designs.

> Status: infrastructure scaffold only. No product features yet.

## Stack

| Workspace | Purpose | Tech |
|---|---|---|
| `apps/web` | Frontend | Next.js 16, React 19, Tailwind CSS 4, TypeScript |
| `apps/api` | Backend API | NestJS 12, TypeScript (ESM), Vitest |
| `packages/database` | Schema, migrations, client | Prisma ORM 7, PostgreSQL 18 |
| `packages/shared` | Shared types and validation | Zod 4 |
| `packages/game-engines` | Original, deterministic game logic | TypeScript |
| `packages/ui` | Shared React components | React 19 |
| Infra | Database, cache | PostgreSQL 18 + Redis 7.4 (Docker Compose) |
| Tests | End to end | Playwright (Chromium) |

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
npm run dev:api                   # http://localhost:4000
npm run dev:web                   # http://localhost:3000
```

## Health checks

| Check | How |
|---|---|
| All services | `npm run health` |
| Named services | `npm run health -- postgres redis` |
| Web | `GET http://localhost:3000/api/health` |
| API liveness | `GET http://localhost:4000/health/live` |
| API readiness (Postgres + Redis) | `GET http://localhost:4000/health` (503 if any dependency is down) |
| Containers | `docker compose ps` (Redis: `redis-cli ping`, Postgres: `pg_isready`) |
| End to end | `npm run test:e2e` |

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
- **Playwright in WSL** needs system libraries once: `sudo npx playwright install-deps chromium`.
  Until then, run e2e tests from Windows against the WSL servers.
- Only Chromium is configured in Playwright. Firefox and WebKit can be added for Linux/CI runs.

## Rules

- No real money, ever. See `.claude/rules/demo-only.md`.
- No deployment and no remote repository creation without explicit approval.
- Never commit `.env` or print secrets.
