# Testing rules

- Game engines: unit tests that cover deterministic outcomes for fixed seeds, plus statistical tests
  for return-to-player and distribution over many rounds.
- API: Vitest unit tests beside the code (`*.spec.ts`) and e2e tests in `apps/api/test/`.
- Web and cross-service flows: Playwright tests in `tests/e2e/`, Chromium project.
- Every new service dependency gets a probe in `scripts/health-check.mjs` and the API `/health` report.
- Run `npm run health` before e2e tests. Report failures with their output; never mark a check as
  passing without running it.
