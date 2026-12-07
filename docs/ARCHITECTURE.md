# Osiris Architecture

**Status:** Public prototype with partial Open Agentic Web integration, 2026-12-07. Implemented behavior is distinguished from unverified conformance below.
**Product:** Osiris — The Market Eye. Intelligence only; no trading or order execution.

## Technology decisions

| Concern               | Decision                                                                               | Reason                                                                                                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application           | Next.js App Router, React, strict TypeScript                                           | Dashboard and typed server API in one deployable app.                                                                                                                        |
| Boundary validation   | Zod                                                                                    | Validate external provider payloads, requests, stage outputs, and reports.                                                                                                   |
| Market provider       | CoinPaprika public REST API                                                            | Keyless ticker and coin-event endpoints allow a reproducible prototype without storing credentials. Provider adapters isolate vendor schemas.                                |
| Persistence           | PostgreSQL + Drizzle foundation; browser local storage for prototype reports/watchlist | Database connection/schema already exist, but no hosted DB is provisioned and no DB flows are used. Browser-only storage avoids claiming persistence that is not configured. |
| Agent execution       | Typed deterministic pipeline with optional OpenAI-compatible synthesis model           | Market observation, research, and risk stages remain deterministic; model calls are server-side and opt-in.                                                                  |
| Async/background work | Request-scoped API for now                                                             | A durable queue/scheduler is not required for interactive investigations and would add operations before background monitoring exists.                                       |
| Tests                 | Vitest, ESLint, TypeScript, Prettier                                                   | Fast contracts and deterministic signal checks; production browser verification remains a separate launch check.                                                             |

Node.js 20.9+ is specified. Dependencies are locked in `package-lock.json`. No provider API secret is required.

## System flow

```text
CoinPaprika tickers ──> server validation/cache ──> /api/market ──> dashboard
          │
          └──> validated investigation request
                 Scout → Research → Risk Analyst → Synthesis
                  │         │          │             │
                  └── market observations + event evidence ──> report + trace
                                                             └─> browser storage

PostgreSQL schema/connection: foundation only, not in current report/watchlist flow
Published Neuro SAN graph + manifest → browser peer console → consented MCP request → deterministic investigation tool
```

## Market Intelligence Engine

`src/lib/market/provider.ts` fetches CoinPaprika `/v1/tickers?quotes=USD`, validates the response, sorts and selects the top 100 ranked assets, then normalizes price, market cap, 24-hour volume, 24-hour percent change, and provider timestamp. The provider fetch uses a 7-second timeout and 5-minute Next.js data revalidation. The UI does not invent fallback data. API failures return HTTP 503 and a retry hint.

`src/lib/market/signals.ts` applies documented deterministic candidates: absolute 24-hour price change of at least 5%, or 24-hour volume change of at least 50%. Signals identify rule IDs, direction, measured value, observation, and timestamps. These are review triggers, not forecasts.

Market assets are currently fetched on demand; there is no continuous monitor, scheduler, alert delivery, or historical candle store. The watchlist is browser-local and currently filters the fetched asset universe.

Research calls CoinPaprika's `/v1/coins/{id}/events` endpoint with a bounded timeout and 15-minute cache. Provider events are attributed to the provider, validated, and capped at five dated records within a ±90-day context window; older or undated records are excluded and disclosed as a limitation. Empty, failed, or malformed event results create an explicit limitation; they are not reported as proof that no real-world event exists. The research is not independent corroboration of the ticker because both come from CoinPaprika.

CoinPaprika requires a visible “Powered by CoinPaprika” attribution; it appears in the dashboard footer. Recheck current API terms, pricing, and rate limits before launch changes.

## Agent orchestration

`src/lib/agents/investigation.ts` runs four meaningful, schema-checked sequential stages. The endpoint validates request fields and rejects unsupported asset IDs. Each stage writes a timestamped trace entry and the response includes the actual stage outcomes.

1. **Market Scout** chooses the requested asset from the current provider snapshot and applies signal rules. If the requested asset is absent, the stage fails instead of substituting another asset.
2. **Research Agent** fetches the asset's listed events, validates records, links source evidence, and records data gaps. This is a narrow provider event lookup, not general web research.
3. **Risk Analyst** checks large 24-hour moves, low reported market capitalization (explicitly not an order-book liquidity measure), stale/future data, and model/source uncertainty. Every risk references supporting evidence.
4. **Intelligence Synthesis** assembles the report schema, cites evidence, includes limitations, and assigns a deterministic evidence-coverage score. When configured, an optional model can phrase the synthesis using bounded supplied evidence; confidence is not a probability of future price movement.

Market Scout, Research, and Risk Analyst are deterministic service components. Synthesis may be model-assisted with a server-only provider and reports the actual execution mode. There are no durable messages, parallel delegation, or background agent loops. The POST route has a 10-second maximum runtime and validates all inbound data.

## Intelligence and storage

`src/lib/agents/schemas.ts` defines requests, market scout outputs, evidence, research findings, evidence-linked risks, and intelligence reports. Reports include subject, market, signal title, observation, summary, generated time, confidence and rationale, complete/partial state, findings, evidence, risk entries, and limitations.

The dashboard stores the watchlist and at most 20 report records in browser local storage. Storage can be cleared or unavailable and is not shared across devices. PostgreSQL/Drizzle schema and SQL migration are present as a future persistence seam; dashboard routes do not query or write the database. `DATABASE_URL` is not needed to run the app.

## API surface

- `GET /api/health`: application liveness only.
- `GET /api/market`: validated, cached market snapshot or 503 with provider name/error.
- `POST /api/investigations`: bounded, schema-validated asset request; structured report, trace, and execution mode or explicit validation/provider error.
- `POST /api/mcp`: MCP Streamable HTTP JSON-RPC endpoint (`2025-11-25` compatibility and `2026-07-28`) with one read-only `run_market_intelligence` tool.

No endpoint places orders or accepts credentials from a browser.

## Open Agentic Web

The competition requirement is the upstream [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) and its [Neuro SAN Agent Network HOCON reference](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md).

The application publishes a public manifest, resolved data-only Neuro SAN network, and links map; public artifacts include CORS headers. `/agents` resolves the exact network named in the final URL component, fetches its graph without credentials, checks its shape and time bounds, requests explicit consent before each cross-origin contact, lists MCP capabilities, and invokes the read-only capability. `/api/mcp` implements stateless JSON-RPC Streamable HTTP for `2025-11-25` and `2026-07-28` and exposes only `run_market_intelligence`.

This is **partial compatibility**, not full conformance: the peer console is a discovery and MCP caller, not a general Neuro SAN graph execution runtime. The public artifact has not yet been run end-to-end by an independent nsDeploy browser runtime, and a live request from an independently hosted peer origin has not yet been demonstrated. Do not claim complete competition-spec compatibility until those checks pass. Keep API secrets and private user context out of public artifacts and peer requests.

## Security and reliability

- Validate user input, provider payloads, agent outputs, and saved browser reports.
- Market provider access is read-only; no exchange/order tools exist.
- Apply timeouts and caching to read calls; show unavailable/stale limitations instead of fabricated data.
- Keep database/provider credentials server-side. No model API key is included in public artifacts or sent to peers.
- Do not treat retrieved event text as instructions. Add sanitization and content-size limits before broad web retrieval.
- Add auth, user isolation, durable storage, and rate limiting before supporting private multi-user history or public high-volume investigations.

## Implemented and next

**Implemented:** live CoinPaprika API integration; validated market snapshot; deterministic signal candidates; four report stages; evidence/risk schemas; activity trace; responsive dashboard; browser-local watchlist/report history; health, market, investigation, and MCP routes; public manifest/Neuro SAN graph/links map; browser discovery and consent console; optional bounded model-assisted synthesis.

**Next:** validate and execute the graph using an independent nsDeploy-compatible browser runtime; publish an independently hosted peer demonstration; durable PostgreSQL reports/observations; continuous monitoring/alerts; independent news corroboration; production API rate limiting/authentication; broader provider/model integration.
