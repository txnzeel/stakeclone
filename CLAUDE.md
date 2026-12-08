# Stakeclone

A **demo-only** online gaming platform built as an npm-workspaces monorepo. All balances are play-money
`DEMO_CREDITS`. There are no real-money deposits, withdrawals, payment providers, crypto wallets or
cash-out paths, and none may be added. Games are **original designs**; do not copy the names, art,
branding, rules presentation or look of any existing casino or game brand.

## Layout

| Path | What | Stack |
|---|---|---|
| `apps/web` | Player-facing frontend | Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4 |
| `apps/api` | Backend API | NestJS 12 (ESM, Vitest) |
| `packages/database` | Prisma schema, migrations, client factory | Prisma ORM 7 + `@prisma/adapter-pg` |
| `packages/shared` | Shared types and Zod 4 schemas | TypeScript, Zod |
| `packages/game-engines` | Pure, deterministic game logic | TypeScript, no I/O |
| `packages/ui` | Shared React components (source, transpiled by Next) | React 19 |
| `scripts/health-check.mjs` | Independent web/api/postgres/redis checks | Node 24 |
| `tests/e2e` | Playwright end-to-end tests (Chromium) | Playwright |

Each app has its own `AGENTS.md` (pulled in by its `CLAUDE.md`) with framework-specific notes. Read it
before editing that app: both Next.js 16 and NestJS 12 are newer than most training data.

## Commands (run from the repo root)

- `npm install`, then `npm run build:packages` (packages must be built before the apps use them)
- `npm run infra:up`: start Redis and PostgreSQL (Docker Compose, `docker-db` profile)
- `npm run dev:api` (port 4000), `npm run dev:web` (port 3000)
- `npm run db:generate`, `npm run db:migrate`
- `npm run health` or `npm run health -- redis postgres`
- `npm run test:e2e`

## Environment

- A single `.env` at the repo root (copy from `.env.example`). Apps and Prisma load it from there.
- **Develop inside WSL2 (Ubuntu), in `~/stakeclone`.** Windows Smart App Control blocks unsigned
  native binaries (Next SWC, rolldown, oxlint, Playwright Firefox/WebKit), so `npm` commands must run
  in WSL with the Linux Node in `~/.local/node`. Do not run `npm install` from Windows against this tree.
- PostgreSQL 18 and Redis 7.4 both run in Docker Compose (`stakeclone-postgres` on 127.0.0.1:5433,
  `stakeclone-redis` on 127.0.0.1:6379). The Windows PostgreSQL service on 5432 is not used.
- `D:\stakeclone` is the original Windows copy and is not kept in sync.

## Ground rules

- Use Context7 (or the docs bundled in `node_modules/next/dist/docs`) before writing code against a
  library API. Do not rely on memory for Next.js 16, NestJS 12, Prisma 7, Tailwind 4 or Zod 4.
- Never print, log or commit secrets. `.env` is gitignored; only `.env.example` is committed.
- Workspace packages are ESM. Relative imports in `apps/api` and the built packages end in `.js`.
- Validate all external input with Zod schemas from `@stakeclone/shared`.
- Game outcomes come only from `@stakeclone/game-engines` and are computed server-side.
- Do not add hosted telemetry, analytics or deploy integrations without the user's approval.
- Do not deploy anything, and do not create remote repositories, without explicit approval.

See `.claude/rules/` for detailed rules and `.claude/agents/` for specialist subagents.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
