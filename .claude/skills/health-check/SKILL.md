---
name: health-check
description: Check that Stakeclone's local services (web, api, PostgreSQL, Redis) are up, and diagnose the ones that are not. Use before e2e tests, after changing infrastructure, or when the user asks whether the stack is running.
---

# Stakeclone health check

1. Work in the WSL shell in `~/stakeclone`. Make sure both containers are running:
   `docker compose --profile docker-db ps` (use `docker.exe` if Docker's WSL integration is off).
   If they aren't, run `npm run infra:up` and wait until both report `healthy`.
2. Run the independent checks from the repo root:
   `npm run health` (all checks) or `npm run health -- postgres redis` (named checks only).
3. For each FAIL:
   - **postgres**: `docker compose logs --tail 50 postgres`. If the container is healthy but auth fails, the
     `DATABASE_URL` credentials in `.env` are wrong. Ask the user to fix them; never ask for the password
     in chat and never print `.env`.
   - **redis**: `docker compose logs --tail 50 redis`.
   - **api**: is it running? (`npm run dev:api`). Then `curl http://localhost:4000/health` for the
     per-dependency report.
   - **web**: is it running? (`npm run dev:web`). Check the Smart App Control note in README if the
     Next.js SWC binary fails to load.
4. Report each service as PASS/FAIL with the evidence. Do not claim a service works without a passing check.
