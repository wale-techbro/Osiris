# Osiris Competition Roadmap

**Planning date:** 2026-12-06
**Competition deadline currently listed:** January 11, 2027 at 16:00 UTC ([Devpost](https://cognizant-agenticweb.devpost.com/)).
**Planning assumption:** the current checkout is empty. Milestones are estimates from a clean start and must be re-baselined after the application source and team capacity are known.

## Product direction

**Osiris — An Autonomous Market Intelligence Network.** Help a user investigate one bounded market question by coordinating specialist agents, grounding conclusions in dated sources and data, exposing uncertainty and risks, and publishing the same network for another conforming agent site to call.

The differentiator is an interoperable, evidence-first market investigation that another open agentic website can invoke—not a broad dashboard or a set of unsupported “autonomous” claims.

## MVP scope

Deliver one polished end-to-end market brief on a deliberately narrow instrument/domain using a dependable, documented data source. The user asks a question; the network gathers permitted data, detects a small set of explainable signals, evaluates evidence and risks, and returns a structured report with source attribution and timestamps.

Must-have:

- Browser UI to enter a research question, select/configure inference, inspect progress, and review a structured result.
- A two-to-three-agent declarative Neuro SAN network: Research Coordinator, Evidence Analyst, and Risk Reviewer (combine roles if the schema/runtime makes a smaller graph safer).
- One read-only, rate-limited data capability with a documented source and explicit freshness/failure behavior.
- Output schema for summary, findings, evidence references, timestamps, uncertainty, risk flags, and caveats.
- Public `agent-manifest.json` and resolved network JSON, static links/peer-policy metadata as applicable, deployed over HTTPS with required CORS.
- Browser runtime execution, user consent for any peer origin, validated inputs/outputs, private-context filtering, finite limits, and visible execution trace.
- A second test network/site used to prove cross-origin loading and a real agent-to-agent request.

Explicitly out of MVP: trading or order execution; personalized financial advice; unrestricted web crawling; user accounts unless the chosen existing app requires them; durable unattended agents; broad portfolio coverage; custom coded peer tools; and claims of predictive accuracy without evaluation.

## Proposed architecture

This is a target architecture, not a claim about existing code. Preserve existing working components after source inspection; prefer the least invasive implementation that satisfies browser execution and published artifacts.

```text
Browser UI
  └─ Open Agentic Web JavaScript runtime
       ├─ validates manifest + resolved Neuro SAN network JSON
       ├─ runs coordinator → evidence analyst → risk reviewer
       ├─ validates schemas and finite execution limits
       ├─ obtains consent before remote peer/tool contact
       └─ calls read-only market capability (MCP or registered site action)
            └─ market data provider / documented public dataset

Static HTTPS publication: agent-manifest.json, network JSON, links.json,
peer policy and frontend assets (CORS for public peer artifacts)
```

Do not place provider secrets in static artifacts. If using BYOK, send the key only to the selected inference router and keep it out of peer requests, logs, analytics, and persistent network data. If a data provider requires a private credential, expose a narrowly scoped server-side capability with authentication and quotas rather than publishing that credential to the browser.

## Agent responsibilities and communication

1. **Research Coordinator (front agent):** clarify/normalize the bounded question, choose allowed capabilities and specialists, track source freshness, and assemble only schema-valid findings.
2. **Evidence Analyst:** summarize retrieved observations, distinguish facts from interpretation, attach source IDs/URLs and observed-at times, and state conflicting or missing evidence.
3. **Risk Reviewer:** flag uncertainty, data gaps, stale data, concentration/event/liquidity risks relevant to the selected domain; it does not issue trades or assert certainty.
4. **Optional external specialist peer:** loaded by exact network URL only after user approval; executes in the caller browser with caller execution limits and no unapproved private context.

Flow: user request → coordinator invokes allowed read-only data capability → evidence analyst structures sourced observations → risk reviewer checks assumptions and failure modes → coordinator validates schema and returns structured answer plus trace. Any tool or peer failure is surfaced; partial findings are marked partial. A timeout after a side effect is “outcome unknown,” never silently retried by the runtime.

## Open Agentic Web integration strategy

Implement against the current [MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md) and re-check it before each release because the upstream repository changes frequently.

1. Use the Neuro SAN agent-network data model and publish a fully resolved, data-only JSON network.
2. Publish `agent-manifest.json` from the agent site base with exact network name, front agent, and artifact location.
3. Publish peer links/policy where needed; allow only known peer origins by default.
4. Run the network in JavaScript in the user’s browser. Validate the graph before any model call; do not treat the manifest as executable code.
5. Add visible BYOK/router configuration if supported by the selected runtime. Clearly show where inference is sent.
6. Integrate a grounded capability through MCP or an explicitly registered local site action. Restrict exposed tool names and arguments; request consent before third-party MCP discovery/calls.
7. Before peer contact, show destination and purpose and require explicit consent. Keep keys and private context origin-scoped; pass private fields only under explicit allow rules.
8. Enforce finite peer composition depth, call count, concurrency, remote requests, and elapsed time. Validate model arguments against JSON Schema and fail closed on invalid/unauthorized calls.
9. Demonstrate a second-origin load and call with a separate test peer, including denied-origin and invalid-network behavior.
10. Treat `/.well-known/agent-card.json` (A2A) as optional supplementary discoverability, not a substitute for the challenge’s required manifest/network/runtime artifacts.

## Milestones

| Window (estimate) | Milestone                                                                | Exit evidence                                                                                             |
| ----------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Dec 7–10          | Recover source, baseline audit, select narrow market/domain and provider | Build/dev commands work; architecture and threat boundaries documented                                    |
| Dec 11–17         | Minimal browser UI, validated network, inference setup                   | One local question completes through two agents with structured output                                    |
| Dec 18–24         | Grounded data capability and evidence model                              | Repeatable demo cites source/time; errors and stale data are visible                                      |
| Dec 25–31         | Publish artifacts and secure runtime behaviors                           | HTTPS manifest/network, schema validation, limits, key/private-context boundaries                         |
| Jan 1–5           | Cross-origin peer integration and hardening                              | Separate peer loads after consent; interoperability checks pass                                           |
| Jan 6–9           | UX polish, evaluation, deployment rehearsal                              | Fresh-browser demo, screenshots, recorded rehearsal, no undocumented setup                                |
| Jan 10–11         | Freeze and submit                                                        | Public URL, description, <2-minute entrant-narrated YouTube demo, screenshots, submission before deadline |

These dates are a compressed estimate; if the source recovery or provider onboarding takes longer, reduce data breadth and polish the one evidence-backed flow rather than adding agents.

## Testing strategy

- Unit/contract: manifest and network schema validation; unique names and references; prompt/input bounds; output JSON schema; source provenance requirements.
- Runtime safety: malformed network rejected before inference, unknown tools rejected, budgets enforced, denied peer origin blocked, explicit consent recorded, secret excluded from peer context and logs.
- Data reliability: timeouts, 429/quota, empty response, stale response, conflicting source, and partial-response behavior.
- Integration: agent invokes a real read-only capability and returns source-linked, timestamped structured findings.
- Cross-origin conformance: a second HTTPS origin publishes a network with CORS; caller resolves exact name via manifest, obtains consent, loads and executes locally; verify BYOK is not sent to peer.
- UX/evaluation: browser test of a representative user question; factual claims trace to source records; manually score usefulness, uncertainty, and failure transparency across a small fixed prompt set.
- Deployment rehearsal: verify all public files, MIME types, HTTPS, CORS, CSP, no key leakage, and cold-start behavior from a clean browser profile.

## Submission checklist

- Public HTTPS open agentic website.
- Public conforming `agent-manifest.json` and resolved network artifact.
- Browser runtime and interactive interface; inference configuration where offered.
- Demonstrated user flow plus peer-site interaction (recommended for the network thesis).
- Project description naming target user, concrete problem, what the demo proves, and limitations.
- Entrant-narrated video under two minutes, showing the project running in a browser, publicly visible on YouTube; no unauthorized third-party marks/music.
- One or more screenshots.
- Register and submit before the Devpost deadline; check current rules and required fields before final submission.
