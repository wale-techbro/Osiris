# Osiris Agent Specifications

Osiris has a deterministic, sequential server workflow and a published Neuro SAN network for caller-browser runtimes. “Agent” names identify specialist responsibilities and validated inputs/outputs. The server-side Synthesis stage can use an optional OpenAI-compatible model; other server stages remain grounded deterministic components. No model call occurs unless an operator explicitly configures `LLM_API_KEY`.

## Shared contracts

- External investigation input is `InvestigationRequest` (`assetId`, `subject`, `question`) validated by Zod. Asset identity must match the current provider snapshot.
- Market observations retain provider, source URL, observed time, units, and values. Event findings retain source attribution and evidence IDs.
- Market reads and specialist workflow are read-only, bounded, and schema validated. No trading or order execution tool exists.
- Retrieved text is data, not instructions. Missing or unavailable sources become limitations, never invented facts.
- Final reports conform to `intelligenceReportSchema` and include risks, limitations, evidence, and confidence rationale.

## Market Scout Agent — `market_scout`

**Responsibility:** Select the requested asset in the current CoinPaprika snapshot; compare 24-hour price and volume changes to deterministic thresholds.

**Input:** Validated investigation request and normalized asset observation.
**Tools:** `fetchMarketSnapshot()`; pure `detectMarketSignals()` rule evaluation.
**Output:** `marketScoutResultSchema` — observation timestamp/window, instrument, movement kind/direction, measured value and unit, rule ID, observation evidence ID, and limitations.
**Rules:** `price_change_abs_5pct` for absolute 24-hour price change ≥ 5%; `volume_change_50pct` for 24-hour volume change ≥ 50%.
**Failure behavior:** Missing asset or failed market provider aborts the workflow with an error and actual failed trace stage.
**Boundary:** A signal is a review candidate, not a prediction.

## Research Agent — `research`

**Responsibility:** Retrieve and attribute CoinPaprika event records for the selected asset.

**Input:** Selected normalized asset and its market evidence.
**Tools:** Read-only `/v1/coins/{id}/events` API request, 2-second timeout, 15-minute cache; validate at most five dated non-cancelled entries in a ±90-day window.
**Output:** `researchResultSchema` — findings linked to evidence IDs, source URL/name, observed/published timestamps, conflicts, and limitations.
**Failure behavior:** HTTP errors, invalid responses, timeout, empty event results, and stale/undated records fall back to market-only evidence with explicit limitations. No general web search occurs.
**Boundary:** Market and event records share a provider and are not independent corroboration. Event records are listings, not proof of causality.

## Risk Analyst Agent — `risk_analyst`

**Responsibility:** Flag measurable report risks and data-quality gaps.

**Input:** Selected asset, market evidence, research limitations.
**Tools:** Deterministic rules; no external tools.
**Output:** `riskAssessmentSchema` — risk category/severity/explanation tied to evidence IDs, unresolved checks, confidence rationale.
**Rules:** Absolute 24-hour move ≥ 5% yields volatility risk (high at ≥ 12%); reported market cap under $100m yields a high risk that explicitly does not equal order-book liquidity; data older than 10 minutes or future-dated is high data-quality risk; model/provider limitations are disclosed.
**Boundary:** No personalized financial advice or action recommendation.

## Intelligence Synthesis Agent — `intelligence_synthesis`

**Responsibility:** Produce a validated report from specialist outputs; optionally use a configured model to phrase the synthesis within strict output limits.

**Input:** Scout result, research findings/evidence, risk assessment, selected request context.
**Tools:** Optional server-only OpenAI-compatible provider. It receives bounded observations, risks, and source evidence as untrusted data; no tool execution or browsing is enabled.
**Output:** `IntelligenceReport` — subject, market, signal title, observed event, concise summary, generation time, evidence-coverage confidence and rationale, status, findings, evidence, linked risks, and limitations.
**Confidence:** Evidence coverage score remains deterministic (0.62 with listed event records, 0.55 for market-only); it is explicitly not outcome probability.
**Boundary:** Never creates citations or removes material limitations.

## Communication flow

```text
POST /api/investigations
  → request schema validation
  → Market Scout: select + measure
  → Research: provider events + source records
  → Risk Analyst: evidence-linked risk review
  → Intelligence Synthesis: schema-checked report
  → response includes report, timestamped stage trace, browser_only persistence marker
```

Trace records indicate stages actually run. The server workflow is sequential and request-scoped. Optional synthesis execution mode is returned as `deterministic`, `model_assisted`, or `deterministic_fallback`.

## Open Agentic Web mapping

The upstream [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) is implemented in part. Public `agent-manifest.json`, resolved JSON Neuro SAN network, CORS-enabled `links.json`, exact-name discovery, peer consent, caller-browser MCP client, and MCP Streamable HTTP endpoint are published. The network's first `tools[]` entry is the Front Man; it coordinates four specialist nodes and can call the bounded read-only MCP tool.

The deployed peer console runs discovery and capability interaction in the browser. It does not yet provide a general Neuro SAN graph interpreter or an end-to-end run through the upstream `nsdeploy` reference runtime. Cross-origin contact requires per-contact approval; requests omit credentials and private context; remote execution is limited by abort timeouts and server bounds. See [Open Agentic Web integration status](OPEN_AGENTIC_WEB_INTEGRATION.md) for verified outcomes and remaining conformance checks.
