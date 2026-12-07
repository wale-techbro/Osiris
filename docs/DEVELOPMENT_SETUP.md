# Development Setup

## Requirements

- Node.js 20.9 or later.
- npm (lockfile version 3; use `npm ci` for reproducible installs).
- A network connection for live CoinPaprika data. No market API key is required.
- PostgreSQL is not required for the current dashboard; database schema/connection code is not connected to report or watchlist flows.

## Install and run

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Visit `http://localhost:3000`. The dashboard requests current data; if the provider fails, it shows an error state and does not substitute demo prices.

## Environment

| Variable       | Required? | Description                                                                                                                              |
| -------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | No        | Reserved for the existing server-only PostgreSQL/Drizzle foundation.                                                                     |
| `LLM_API_KEY`  | No        | Optional server-side key for the OpenAI-compatible synthesis provider. Without it the report uses deterministic synthesis.               |
| `LLM_BASE_URL` | No        | Optional HTTPS base URL for a compatible provider; defaults to `https://api.openai.com/v1`. HTTP is allowed on loopback for development. |
| `LLM_MODEL`    | No        | Provider model name; defaults to `gpt-4.1-mini`.                                                                                         |

Keep `.env.local` out of version control. No market credential is used; model calls are disabled unless `LLM_API_KEY` is explicitly set.

## Current market and report behavior

- `GET /api/market` retrieves CoinPaprika's USD ticker list, validates and normalizes the 100 highest-ranked assets, and caches provider reads for five minutes. Provider failures return HTTP 503.
- `POST /api/investigations` validates `assetId`, `subject`, and `question`; runs the specialist workflow; and returns a schema-checked report, trace, execution mode, or explicit error.
- `POST /api/mcp` implements MCP Streamable HTTP (`2025-11-25` compatibility and `2026-07-28`) with `initialize`, `ping`, `tools/list`, and `tools/call`. The only tool is read-only `run_market_intelligence`; requests are limited to 8 KiB and report calls are bounded by the Vercel function and provider timeouts.
- `GET /agent-manifest.json`, `/osiris_market_intelligence.network.json`, and `/links.json` publish public CORS-enabled artifacts. Network identity is the final URL path component, for example `https://osiris-lac.vercel.app/osiris_market_intelligence`.
- `/agents` is the browser peer console. It retrieves the exact network entry and graph without credentials, requests explicit consent for each cross-origin contact, then discovers and calls the MCP capability with user-visible fields only.
- Market ticker observations are cached five minutes; asset event lists are cached fifteen minutes. API responses may be delayed. Report timestamps and limitations disclose this.
- Browser-local storage retains up to 20 reports and watchlist selections in that browser only. Clearing browser storage removes them.
- Health is liveness only. It does not test market provider availability or PostgreSQL.

## Database foundation

`src/lib/db/` contains a PostgreSQL connection and Drizzle table schema, and `drizzle/0000_create_intelligence_reports.sql` is the initial SQL migration. No production DB is provisioned; current routes do not use it. If exercising the foundation, set `DATABASE_URL` in `.env.local` and apply the SQL migration with `psql` from a trusted environment. Do not place connection strings in client code or commit them.

## Commands

```powershell
npm run dev          # Next.js development server
npm run typecheck    # strict TypeScript check
npm run lint         # ESLint
npm test             # Vitest
npm run format:check # Prettier verification
npm run build        # production build
npm start            # serve the production build
```

## Endpoints

- `GET /api/health` — HTTP 200 liveness response with status, service, timestamp.
- `GET /api/market` — provider snapshot or clear 503 error.
- `POST /api/investigations` — JSON body `{ "assetId": "btc-bitcoin", "subject": "Bitcoin (BTC)", "question": "What stands out in the latest 24-hour market data?" }`.

## Known limitations

- Market feed and event research use one provider; the event lookup is narrow and not independent news corroboration.
- Optional LLM synthesis only; scout measurements, source retrieval and risk rules remain deterministic. The Neuro SAN network declares four caller-runtime specialist agents; interoperability with a full external reference runtime remains to be verified.
- No continuous monitoring, background scheduler, alert delivery, durable report storage, authentication, or user isolation.
- The MCP service is public and read-only. Add production rate limiting/authentication before expanding capabilities or enabling costly default model calls.
