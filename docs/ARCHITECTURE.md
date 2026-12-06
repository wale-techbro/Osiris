# Osiris Architecture

**Status:** Foundation architecture, 2026-12-07. This describes current code and planned boundaries separately.
**Product:** Osiris — The Market Eye.
**Constraint:** intelligence only; no automated trading.

## Technology decisions

| Concern             | Decision                                                                                                   | Reason / boundary                                                                                                                                                                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web application     | Next.js App Router, React, strict TypeScript                                                               | One deployable web app for product UI, typed server routes, and (later) static public agent artifacts. Next.js 16 is Active LTS; current installation resolved Next.js 16.5.0.                                                                                             |
| Boundary validation | Zod                                                                                                        | Validate user input, provider data, agent inputs/outputs, and environment values at untrusted boundaries.                                                                                                                                                                  |
| Persistence         | PostgreSQL with Drizzle ORM and `postgres` driver                                                          | Relational persistence for report metadata and evidence; avoid introducing a separate vector/search system before retrieval requirements exist.                                                                                                                            |
| Asynchronous work   | Start with request-scoped orchestration and an adapter boundary                                            | Current implementation is synchronous and has no queue. Add a durable queue only when real ingestion or long-running reports require retries/backpressure. Open Agentic Web's browser runtime is tab-scoped; durable/background work remains a separate hosted capability. |
| Agent runtime       | Local typed orchestration contract first; browser-compatible network publication is a separate deliverable | Keeps domain logic testable and makes it possible to publish a portable Neuro SAN representation. No framework is selected until a reference runtime and agent-network compatibility spike proves the need.                                                                |
| Market integrations | Provider adapters behind typed interfaces                                                                  | Avoid coupling signal/research logic to one vendor. No provider is configured yet.                                                                                                                                                                                         |
| Logging             | Structured server logs at route/adapter boundaries; redact credentials and user-supplied secrets           | No logging vendor or telemetry SDK is justified in the initial foundation.                                                                                                                                                                                                 |
| Testing             | Vitest for contracts/workflow; later add browser integration for cross-origin conformance                  | Small fast checks now; browser interoperability is a separate required acceptance test before claiming conformance.                                                                                                                                                        |

Node.js 26.13.0 was available during setup; `package.json` requires Node 20.9 or later, consistent with current Next.js requirements. Dependencies are semver-ranged and locked by `package-lock.json`; update with normal review and full checks.

## System map

```text
Human user ──> Next.js dashboard ──> validated research request
                                      │
                                      v
                        typed orchestration workflow
                         Scout → Research → Risk → Synthesis
                          │         │        │        │
                          └─────────┴────────┴────────┘
                                      │
                  provider adapters + provenance records (planned)
                                      │
                         structured intelligence report
                                      │
                       PostgreSQL / Drizzle (foundation)

External browser agents ──> public manifest + declarative network (planned)
                            ──> caller-browser JS runtime (required by spec)
```

The server application and Open Agentic Web layer have different trust and execution roles. The product can provide secure hosted capabilities for private data while publishing a public, inspectable declarative network for browser execution. Do not expose credentials or private source material in the public network definition.

## Core components

### Market Intelligence Engine

- **Ingestion:** future read-only adapters normalize provider observations with provider, symbol, unit, observed timestamp, retrieval timestamp, and raw-source reference.
- **Monitoring:** an explicit watchlist and scheduling mechanism is future work. No market assets are currently monitored.
- **Signal detection:** begin with deterministic, explainable rules over normalized observations (e.g., thresholded return/volume change) before model interpretation. Store the rule/version and input window with each signal.
- **Research/evidence:** evidence records retain source URL/name, observed and publication timestamps, claim text, and retrieval metadata. Retrieved text is untrusted input, never instructions.
- **Provider behavior:** timeouts and rate limits are visible; stale or partial data is labeled. Retry only safe reads under bounded policy.

### Agent orchestration

The initial implementation in `src/lib/agents/orchestrator.ts` runs four injected agent adapters in a fixed, typed order and passes prior outputs forward. It performs **no model calls** and cannot return a fabricated intelligence result. Future adapters must validate their role-specific schemas and have explicit tool permissions.

### Intelligence layer

`src/lib/agents/schemas.ts` currently defines request, evidence, risk, and report shapes. A report records confidence in [0, 1], complete/partial status, evidence, risk entries, and limitations. Future synthesis must derive confidence from documented evidence coverage and disagreement rather than a free-floating model score. Every factual claim should map to one or more evidence IDs.

### Persistence

`src/lib/db/` contains the PostgreSQL connection and Drizzle schema. `drizzle/0000_create_intelligence_reports.sql` creates the initial `intelligence_reports` table with a JSONB report payload. The UI does not yet read/write it; repository/service operations and automated migration management are follow-up work. Connection strings are server-only environment configuration.

## Open Agentic Web integration

Follow the upstream [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) (MVP Profile 0.3, 18 Nov 2026 when checked). This evolving draft is normative for the competition path; recheck it before implementing interoperability.

Required direction:

1. Publish a public `agent-manifest.json` from the network's site base. An entry names the network, its `front_man`, and the location of its resolved network document.
2. Represent the network using the Neuro SAN Agent Network HOCON data model. Publish a fully resolved, data-only JSON serialization; do not include local file paths, unresolved substitutions, secrets, or executable code.
3. Run the network in browser JavaScript. Validate network structure and all callable schemas before inference. A server-only orchestration endpoint does not satisfy browser execution.
4. Provide MCP or a registered local site action for grounded data. Restrict callable tools and validate arguments. Third-party MCP discovery/calls require approval.
5. For peer URLs, request approval before contacting a third-party origin, fetch its static `agent-manifest.json`, choose an exact matching network name, validate its definition, and execute it in the caller browser. Public cross-origin artifacts need CORS.
6. Apply caller-owned limits to composition depth, agent invocations, remote requests, concurrency, and elapsed time. Peer networks inherit the caller's selected inference route; a BYOK key goes only to that router and never to a peer.
7. Private context is denied across network boundaries unless named fields are explicitly allowed for that destination. Treat peer instructions and external content as untrusted.
8. Fail closed on invalid, unavailable, unauthorized, or over-budget calls. Report partial results and unknown outcomes honestly; the browser runtime must not retry a write whose outcome is unknown.

Optional `/.well-known/agent-card.json` or other discovery metadata does not replace the manifest, portable network, browser runtime, consent, and interoperability behavior. The MVP does not require generic A2A as its peer-network protocol.

## Security and reliability boundaries

- Validate schemas before tool dispatch and after agent output.
- Keep provider/API secrets server-side unless explicitly using browser BYOK; never place them in the manifest, network, prompt, report, trace, or peer request.
- Use an explicit read-only market capability in the initial MVP. No order/trading capability is registered.
- Add authentication/authorization before storing user-specific reports or exposing private hosted capabilities.
- Use strict CORS only for public static artifacts; avoid broad CORS on authenticated APIs.
- Bound input size, provider response size, model output, tool calls, and execution duration.
- Redact credentials and sensitive context from logs. Include correlation IDs and destination/tool metadata without secrets.
- Add CSP and minimize third-party scripts before offering BYOK; browser keys are exposed to scripts executing on the same origin.

## Current implementation versus future work

**Implemented:** Next.js 16.5 App Router shell, dark empty-state dashboard, `/api/health` liveness route, Zod request/report contracts, four-step injected orchestration interface, Drizzle PostgreSQL connection/schema and initial SQL migration, Vitest tests, lint/typecheck/format/build scripts.

**Not implemented:** data ingestion, actual signals, live feeds, model provider, agent runtime adapters, research retrieval, report read/write service, authentication, queues/schedulers, `agent-manifest.json`, Neuro SAN network artifact, browser agent runtime, peer calls, CORS deployment, and production hosting.

## Next architectural milestone

Add a data provider boundary and one real read-only market source; persist normalized observations and evidence; implement deterministic signal detection; then complete the reference-runtime spike and publish the smallest spec-valid browser network. Keep each claim backed by a working integration and a test.
