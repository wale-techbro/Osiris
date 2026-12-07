# Open Agentic Web Integration Status

**Profile reviewed:** Worldwide Agentic Web MVP Profile 0.3 (18 November 2026) and the Neuro SAN Agent Network HOCON reference, reviewed 7 December 2026.

**Status:** Partial compatibility implemented. Full conformance is not claimed.

## Public deployment artifacts

- Manifest: <https://osiris-lac.vercel.app/agent-manifest.json>
- Network URL: <https://osiris-lac.vercel.app/osiris_market_intelligence>
- Resolved Neuro SAN JSON: <https://osiris-lac.vercel.app/osiris_market_intelligence.network.json>
- Peer link map: <https://osiris-lac.vercel.app/links.json>
- Browser discovery/capability console: <https://osiris-lac.vercel.app/agents>
- MCP Streamable HTTP endpoint: <https://osiris-lac.vercel.app/api/mcp>

The manifest's network entry selects `osiris_market_intelligence`, names `osiris_intelligence_coordinator` as the front man, and resolves the JSON network artifact. The network's first `tools[]` item is the front man. Its internal agents are `market_scout`, `research_agent`, `risk_analyst`, and `intelligence_synthesizer`. No executable code, API key, private user data, or environment substitution is published in the network.

## Capability and request behavior

`/api/mcp` implements stateless JSON-RPC over Streamable HTTP. It supports `2026-07-28` request metadata headers and the earlier `2025-11-25` initialize flow. `tools/list` exposes one capability: `run_market_intelligence`. The tool validates a bounded asset ID, subject, and question; reads live CoinPaprika data; and returns the existing structured report, evidence, limitations, execution trace, and execution mode. It cannot place an order or invoke arbitrary tools.

The browser console accepts a peer URL whose final path component is the network name. It fetches the publisher's manifest, matches the exact entry, loads the declared network file, checks its basic Neuro SAN shape and same-origin artifacts, then lists MCP capabilities. Before each third-party-origin fetch or MCP request, the console names the origin and purpose and asks the user to approve. It sends no cookies, credentials, API key, or `sly_data`, refuses redirects, and applies bounded fetch timeouts and artifact sizes.

Static artifacts have `Access-Control-Allow-Origin: *`. The MCP endpoint has CORS preflight support for JSON and MCP request headers. The browser route is deliberately a discovery and capability client; it is not a general-purpose Neuro SAN graph interpreter.

## Model and fallback

Server synthesis can call an OpenAI-compatible provider only when `LLM_API_KEY` is explicitly configured. `LLM_BASE_URL` and `LLM_MODEL` select the provider endpoint and model. The key is used only server-side and is absent from public artifacts and peer request bodies. No model credentials are required for the deterministic investigation path. Responses report `executionMode` as `model_assisted`, `deterministic`, or `deterministic_fallback`.

In an external Neuro SAN runtime, the network's router metadata points to the OpenAI-compatible router. The runtime can use its own supported BYOK selection. Credentials belong to that runtime's selected model router and must never be forwarded to Osiris as the peer.

## Verification status

Automated tests cover:

- Manifest and Neuro SAN artifact shape, front-man ordering, and MCP tool reference.
- Exact-name peer discovery and consent before each cross-origin contact.
- Refusal before contacting a denied origin, and same-origin artifact enforcement.
- MCP capability discovery and invocation with `credentials: omit`, current-protocol headers, no private context, and bounded timeout.
- MCP CORS, bounded input, malformed JSON, header mismatch, schema rejection, evidence URL provenance, and honest failure results.
- Optional provider structured output validation and no-key deterministic mode.

Still required before claiming full competition compatibility:

1. Validate and run this published graph end-to-end with an independent current `nsdeploy` or other conforming Neuro SAN browser runtime.
2. Demonstrate a live capability request from an independently hosted peer origin in a clean browser, including allowed and denied consent paths.
3. Verify the deployed artifact CORS headers and MCP exchange from that independent origin after deployment.
4. Confirm the upstream competition's current official validator accepts the exact public bundle.

Until those independent checks are complete, describe Osiris as publishing the required artifacts and supporting partial browser/MCP interoperability. Do not state full specification compliance.

## Upstream references

- [Worldwide Agentic Web MVP specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md)
- [Neuro SAN Agent Network HOCON reference](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/agent_hocon_reference.md)
- [Neuro SAN MCP server tools](https://github.com/cognizant-ai-lab/neuro-san/blob/main/docs/mcp_tools.md)
- [nsDeploy reference implementation](https://github.com/cognizant-ai-lab/nsdeploy)
- [MCP Streamable HTTP 2026-07-28](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/basic/transports/streamable-http.mdx)
