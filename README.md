# Osiris — The Market Eye

Osiris is being built as an evidence-first autonomous market intelligence network. This repository is the initial application foundation, not yet a live market-data or AI product. No provider, model, or agent adapter is configured, and the dashboard intentionally shows empty states instead of invented market values.

## Current foundation

- Next.js App Router with strict TypeScript and a responsive dark dashboard.
- Zod schemas for bounded research requests, sourced evidence, risk records, and intelligence reports.
- A sequential four-role orchestration contract that requires explicit agent adapters; missing adapters fail clearly.
- Drizzle ORM/PostgreSQL connection module and initial report table schema.
- Liveness endpoint at `/api/health`.
- Vitest unit tests, ESLint, Prettier, and TypeScript checks.

Open Agentic Web publication/runtime conformance and real market ingestion are planned next steps, not implemented capabilities. See [Architecture](docs/ARCHITECTURE.md), [agent specifications](docs/AGENT_SPECIFICATIONS.md), and [development setup](docs/DEVELOPMENT_SETUP.md).

## Quick start

Requirements: Node.js 20.9 or later and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Visit `http://localhost:3000`. The app can render without a database connection. To enable persistence, configure `DATABASE_URL` and apply the SQL migration in `drizzle/` as described in the setup guide.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

## Health

`GET /api/health` is a liveness check. It returns HTTP 200 with `status: "ok"` when the Next.js process can serve requests. It does not claim that a database, market feed, or agent is ready.

## Product boundary

Osiris is an intelligence platform, not an automated trading bot. This foundation does not place orders or produce investment advice. Market results must be sourced, timestamped, and marked with uncertainty once real providers are integrated.
