# Osiris — The Market Eye

Osiris is an evidence-first market intelligence application. It reads live cryptocurrency market data, identifies deterministic 24-hour movements, researches listed asset events, assesses data and market risks, and returns a structured report with source links and an agent-stage trace. It is an intelligence product, not a trading bot.

**Public prototype:** [osiris-lac.vercel.app](https://osiris-lac.vercel.app)

## What works today

- Next.js App Router dashboard with live market overview, watchlist, signal list, 24-hour visualization, report view, agent activity, research history, and settings.
- CoinPaprika ticker ingestion (top 100 ranked assets), validated with Zod and cached for five minutes. Event research is cached for fifteen minutes. The UI displays provider observation times and shows provider errors rather than fabricated values.
- Four bounded specialist stages: Market Scout, Research, Risk Analyst, and Intelligence Synthesis. Market detection and risk checks are deterministic. An optional server-side OpenAI-compatible model may assist report synthesis; with no key, Osiris uses its deterministic synthesis and identifies the execution mode.
- Reports and the watchlist are stored in the current browser's local storage. They are not shared across browsers or devices and are not saved to PostgreSQL yet.
- `/api/health`, `/api/market`, validated `POST /api/investigations`, and a read-only MCP Streamable HTTP endpoint at `/api/mcp`.
- Public [agent manifest](https://osiris-lac.vercel.app/agent-manifest.json), [Neuro SAN network](https://osiris-lac.vercel.app/osiris_market_intelligence.network.json), and [peer links map](https://osiris-lac.vercel.app/links.json), all with cross-origin GET access.
- Browser peer console at [osiris-lac.vercel.app/agents](https://osiris-lac.vercel.app/agents): exact-name discovery, graph shape checks, per-origin consent, MCP capability inspection, and a bounded structured report request.

The public artifacts use the upstream manifest fields and Neuro SAN agent network data model. The peer console implements browser discovery and MCP capability calls with consent, limits, and no private context. Full graph execution through an independent reference runtime and public cross-origin demonstration still need external verification; Osiris does not claim complete competition-spec conformance yet. See [Open Agentic Web integration status](docs/OPEN_AGENTIC_WEB_INTEGRATION.md), [Architecture](docs/ARCHITECTURE.md), [Agent Specifications](docs/AGENT_SPECIFICATIONS.md), and [Development Setup](docs/DEVELOPMENT_SETUP.md).

## Run locally

Requirements: Node.js 20.9+ and npm.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Market reads use the public CoinPaprika API; no API key is required. `DATABASE_URL` is optional and currently unused by dashboard flows. For the peer console, open `http://localhost:3000/agents`; its default production network URL can be edited to a local network URL.

Optional model synthesis uses `LLM_API_KEY`, `LLM_BASE_URL`, and `LLM_MODEL`. These settings are server-side only. Leave them unset for deterministic operation. No paid model calls are made by default.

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
