# Security rules

- Secrets live only in the root `.env` (gitignored). Commit `.env.example` with placeholders only.
- Never log connection strings, tokens, passwords or session cookies. Redact `postgres://…` URLs in
  error messages (see `apps/api/src/health/health.service.ts`).
- Validate every request body, query and param with Zod schemas from `@stakeclone/shared`.
- Game outcomes and balances are computed and stored server-side only. The client never decides an
  outcome or a balance change.
- Use parameterised queries only (Prisma query API or tagged `$queryRaw`). Never use `$queryRawUnsafe`
  with user input.
- Bind local infrastructure ports to `127.0.0.1` in `docker-compose.yml`.
- New dependencies need a reason. Prefer first-party framework packages. Run `npm audit` after adding one.
- Approve npm install scripts (`allowScripts`) per package and version, never globally.
