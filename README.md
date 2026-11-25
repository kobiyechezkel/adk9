# אלפא דוג

Online dog-training course platform (Hebrew, RTL). Next.js App Router + TypeScript + Tailwind, Supabase (Auth + PostgreSQL).

## Setup

```bash
pnpm install
cp .env.example .env.local   # fill in Supabase values (from Sprint 3)
pnpm exec playwright install chromium   # once, for e2e tests
pnpm dev                     # http://localhost:3000
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm build` / `pnpm start` | Production build / serve |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Unit tests (Vitest) |
| `pnpm test:e2e` | E2E tests (Playwright, 360px / 390px / desktop) |

Plan: `CLAUDE-IMPLEMENTATION-PLAN.md`. Open decisions: `docs/decisions.md`.
