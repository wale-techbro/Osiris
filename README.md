# Osiris — The Market Eye

Osiris is an evidence-first market intelligence prototype. It reads live cryptocurrency market data, identifies deterministic 24-hour movements, researches listed asset events, assesses data and market risks, and returns a structured report with source links and an agent-stage trace. It is an intelligence product, not a trading bot.

**Public prototype:** [osiris-lac.vercel.app](https://osiris-lac.vercel.app)

## What works today

- Next.js App Router dashboard with live market overview, watchlist, signal list, 24-hour visualization, report view, agent activity, research history, and settings.
- CoinPaprika ticker ingestion (top 100 ranked assets), validated with Zod and cached for five minutes. Event research is cached for fifteen minutes. The UI displays provider observation times and shows provider errors rather than fabricated values.
- Four deterministic specialist stages: Market Scout, Research, Risk Analyst, and Intelligence Synthesis. Reports cite evidence, state limitations, and distinguish evidence coverage confidence from predictive probability. No LLM calls are configured.
- Reports and the watchlist are stored in the current browser's local storage. They are not shared across browsers or devices and are not saved to PostgreSQL yet.
- `/api/health`, `/api/market`, and validated `POST /api/investigations` endpoints.

The Open Agentic Web `agent-manifest.json`, portable Neuro SAN network, browser execution runtime, consent flow, and peer agent interoperability are not implemented. Osiris does not claim protocol conformance. See [Architecture](docs/ARCHITECTURE.md), [Agent Specifications](docs/AGENT_SPECIFICATIONS.md), and [Development Setup](docs/DEVELOPMENT_SETUP.md).

## Run locally

Requirements: Node.js 20.9+ and npm.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Market reads use the public CoinPaprika API; no API key is required. `DATABASE_URL` is optional and currently unused by dashboard flows.

## Checks

```powershell
npm run typecheck
npm run lint
npm test
npm run format:check
npm run build
```

## Market data and attribution

Market values and asset event listings are provided by [CoinPaprika](https://coinpaprika.com/). The dashboard includes the required “Powered by CoinPaprika” attribution. Provider snapshots are cached and may be delayed; each report records observed timestamps. CoinPaprika's public API has rate limits, so requests are cached and failures are surfaced. This prototype is not investment advice and provides no order execution.

## Health endpoint

`GET /api/health` is a liveness check only. HTTP 200 means the Next.js process served the request; it does not confirm that CoinPaprika or a database is healthy.
