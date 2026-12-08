# Code style and structure

- TypeScript strict mode everywhere. No `any` without a comment explaining why.
- Workspace packages and `apps/api` are ESM: relative imports end in `.js`; use `import.meta.dirname`.
- Shared types and schemas go in `packages/shared`; do not duplicate them per app.
- `packages/game-engines` must stay pure: no I/O, no `Date.now()`, no `Math.random()`. Randomness comes
  from the `SeedMaterial` passed in.
- `packages/ui` components are presentational: no data fetching, no app-specific state.
- Next.js: Server Components by default; add `"use client"` only where interactivity requires it.
- NestJS: one feature module per domain area under `apps/api/src/<feature>/`.
- Keep files small and focused. Prefer clear names over comments; comment the "why".
