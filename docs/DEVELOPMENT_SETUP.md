# Development Setup

## Requirements

- Node.js 20.9 or later (Node 26.13.0 was used for the initial setup).
- npm 10 or later.
- PostgreSQL only when exercising persistence; the dashboard and liveness endpoint run without it.

## Install and run

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. The dashboard has explicit unconfigured states. It does not query a market API and displays no sample prices.

## Environment

| Variable       | Required now?                               | Description                                                                        |
| -------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| `DATABASE_URL` | No for UI/liveness; yes for database access | PostgreSQL URL used by the server-only Drizzle connection. Never commit the value. |

Environment parsing is centralized in `src/lib/env.ts`; validation occurs when the environment is read. Additional provider/model variables must be added with clear server/client exposure boundaries before use.

## Database

Set `DATABASE_URL` in `.env.local`. Apply the initial migration using `psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f drizzle/0000_create_intelligence_reports.sql`. Connection code is in `src/lib/db/index.ts` and the typed table contract is in `src/lib/db/schema.ts`. Report reads/writes and migration automation are not wired to user flows yet; add a repository/service layer before enabling persistence in the product.

## Commands

```powershell
npm run dev          # Next.js development server
npm run typecheck    # strict TypeScript checks
npm run lint         # ESLint / Next.js rules
npm test             # Vitest tests
npm run format:check # Prettier check
npm run build        # production build
npm start            # serve a built app
```

## Health endpoint

`GET http://localhost:3000/api/health` returns an HTTP 200 JSON liveness response containing `status`, `service`, and an ISO timestamp. It means only that the application process served the request. It does not check PostgreSQL, market APIs, or agents.

## Current limitations

- No market provider credentials or adapters are required or included.
- No inference provider or agent runtime is configured.
- No authentication, migrations, durable worker, or external agent publication is present.
- Before building public Open Agentic Web artifacts, re-read the upstream MVP specification and validate the output against its current Neuro SAN/reference implementation.
