# Osiris Architecture

**Status:** Initial public prototype, 2026-12-07. Implemented behavior is distinguished from roadmap items below.
**Product:** Osiris — The Market Eye. Intelligence only; no trading or order execution.

## Technology decisions

| Concern               | Decision                                                                               | Reason                                                                                                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application           | Next.js App Router, React, strict TypeScript                                           | Dashboard and typed server API in one deployable app.                                                                                                                        |
| Boundary validation   | Zod                                                                                    | Validate external provider payloads, requests, stage outputs, and reports.                                                                                                   |
| Market provider       | CoinPaprika public REST API                                                            | Keyless ticker and coin-event endpoints allow a reproducible prototype without storing credentials. Provider adapters isolate vendor schemas.                                |
| Persistence           | PostgreSQL + Drizzle foundation; browser local storage for prototype reports/watchlist | Database connection/schema already exist, but no hosted DB is provisioned and no DB flows are used. Browser-only storage avoids claiming persistence that is not configured. |
| Agent execution       | Typed, sequential deterministic pipeline                                               | Each specialist owns a distinct transformation and output schema; no LLM credentials or model behavior are implied.                                                          |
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
Open Agentic Web artifacts/runtime: not yet implemented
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
4. **Intelligence Synthesis** assembles the report schema, cites evidence, includes limitations, and assigns a deterministic evidence-coverage score. Confidence is not a probability of future price movement.

The stages are deterministic service components, not autonomous LLM agents. There are no model calls, durable messages, parallel delegation, or background agent loops. The POST route has a 10-second maximum runtime and validates all inbound data.

## Intelligence and storage

`src/lib/agents/schemas.ts` defines requests, market scout outputs, evidence, research findings, evidence-linked risks, and intelligence reports. Reports include subject, market, signal title, observation, summary, generated time, confidence and rationale, complete/partial state, findings, evidence, risk entries, and limitations.

The dashboard stores the watchlist and at most 20 report records in browser local storage. Storage can be cleared or unavailable and is not shared across devices. PostgreSQL/Drizzle schema and SQL migration are present as a future persistence seam; dashboard routes do not query or write the database. `DATABASE_URL` is not needed to run the app.

## API surface

- `GET /api/health`: application liveness only.
- `GET /api/market`: validated, cached market snapshot or 503 with provider name/error.
- `POST /api/investigations`: bounded, schema-validated asset request; structured report and trace or explicit validation/provider error.

No endpoint places orders or accepts credentials from a browser.

## Open Agentic Web

The competition requirement is the upstream [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). It specifies a public `agent-manifest.json`, exact network discovery fields, resolved data-only Neuro SAN Agent Network HOCON representation, caller-browser JavaScript execution, validated tools/schemas, consent before third-party interactions, cross-origin artifact access, private-context deny-by-default, bounded execution, and honest partial/failure outcomes. It is an evolving draft; verify the version and reference implementation immediately before implementing.

The current application does **not** publish the manifest or Neuro SAN network, implement the caller-browser runtime, provide peer discovery/consent, or claim conformance. The server investigation API is not a substitute for that protocol. Keep API secrets and private user context out of any future public network artifact.

## Security and reliability

- Validate user input, provider payloads, agent outputs, and saved browser reports.
- Market provider access is read-only; no exchange/order tools exist.
- Apply timeouts and caching to read calls; show unavailable/stale limitations instead of fabricated data.
- Keep future database/provider credentials server-side. No secrets are bundled into the browser.
- Do not treat retrieved event text as instructions. Add sanitization and content-size limits before broad web retrieval.
- Add auth, user isolation, durable storage, and rate limiting before supporting private multi-user history or public high-volume investigations.

## Implemented and next

**Implemented:** live CoinPaprika API integration; validated market snapshot; deterministic signal candidates; four actual deterministic report stages; evidence/risk schemas; activity trace; responsive dashboard sections; browser-local watchlist/report history; health, market, and investigation routes.

**Next:** test provider failure/route behavior more deeply; durable PostgreSQL report and observation repositories; continuous monitoring/alerts; independent news sources and corroboration; auth and API rate limiting; model adapters only with explicit budgets and evidence constraints; spec-validated Open Agentic Web publication/runtime and interoperability tests.
