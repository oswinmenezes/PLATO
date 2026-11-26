# PLATO

AI-powered, gamified placement preparation and recruitment platform. See `PLAN.md`.

## Setup

1. `npm install`
2. `cp .env.example .env.local` and fill in Supabase keys.
3. `npm run dev`

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` / `lint` / `test` | Checks (Vitest unit tests) |
| `npm run db:start` / `db:stop` / `db:reset` | Local Supabase stack (Docker) |
| `npm run db:new <name>` | New migration in `supabase/migrations/` |
| `npm run db:push` | Apply migrations to the linked remote project |
| `npm run db:types` / `db:types:local` | Regenerate `src/lib/supabase/database.types.ts` |
| `npm run db:test` | RLS policy tests against the linked project (one transaction, rolled back) |

Schema changes only via migrations. Never edit the database by hand.
