import { afterEach, describe, expect, it, vi } from "vitest";
import manifest from "../../../public/agent-manifest.json";
import network from "../../../public/osiris_market_intelligence.network.json";
import {
  agentManifestSchema,
  callPeerCapability,
  discoverPeer,
  listPeerCapabilities,
  neuroSanNetworkSchema,
} from "./client";

const externalOrigin = "https://osiris-lac.vercel.app";
const networkUrl = `${externalOrigin}/osiris_market_intelligence`;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function testFetch(urls: string[]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(input.toString());
    urls.push(url.toString());
    if (url.pathname.endsWith("agent-manifest.json"))
      return jsonResponse(manifest);
    if (url.pathname.endsWith(".network.json")) return jsonResponse(network);
    return jsonResponse({
      result: {
        tools: [
          {
            name: "run_market_intelligence",
            description: "Read only market intelligence.",
            inputSchema: { type: "object", properties: {} },
          },
        ],
      },
    });
  }) as unknown as typeof fetch;
}

afterEach(() => vi.useRealTimers());

describe("Open Agentic Web publication and browser peer client", () => {
  it("validates the published manifest and Neuro SAN network artifacts", () => {
    expect(agentManifestSchema.parse(manifest).networks[0]?.name).toBe(
      "osiris_market_intelligence",
    );
    const graph = neuroSanNetworkSchema.parse(network);
    expect(graph.tools[0]?.name).toBe(manifest.networks[0]?.front_man);
    expect(graph.tools).toHaveLength(5);
    expect(graph.tools[1]?.tools?.[0]).toMatchObject({
      url: "https://osiris-lac.vercel.app/api/mcp",
      tools: ["run_market_intelligence"],
    });
  });

  it("fetches a peer manifest and exact named network only after origin consent", async () => {
    const urls: string[] = [];
    const fetcher = testFetch(urls);
    const consent = vi.fn(() => true);
    const peer = await discoverPeer(networkUrl, {
      currentOrigin: "https://external-agent.example",
      consent,
      fetcher,
    });
    expect(peer.frontMan).toBe("osiris_intelligence_coordinator");
    expect(peer.network.tools).toHaveLength(5);
    expect(consent).toHaveBeenCalledTimes(2);
    expect(urls).toEqual([
      `${externalOrigin}/agent-manifest.json`,
      `${externalOrigin}/osiris_market_intelligence.network.json`,
    ]);
  });

  it("does not contact an unapproved origin", async () => {
    const urls: string[] = [];
    await expect(
      discoverPeer(networkUrl, {
        currentOrigin: "https://external-agent.example",
        consent: () => false,
        fetcher: testFetch(urls),
      }),
    ).rejects.toThrow(/not approved/);
    expect(urls).toHaveLength(0);
  });

  it("rejects a network that redirects its graph to another origin", async () => {
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input.toString());
      if (url.pathname.endsWith("agent-manifest.json")) {
        return jsonResponse({
          ...manifest,
          networks: [
            {
              ...manifest.networks[0],
              hocon: "https://other.example/graph.json",
            },
          ],
        });
      }
      throw new Error("Unexpected second-origin request.");
    }) as unknown as typeof fetch;
    await expect(
      discoverPeer(networkUrl, {
        currentOrigin: "https://external-agent.example",
        consent: () => true,
        fetcher,
      }),
    ).rejects.toThrow(/publisher's origin/);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("lists MCP capabilities and calls one with no credentials or private context", async () => {
    const urls: string[] = [];
    const fetcher = testFetch(urls);
    const consent = vi.fn(() => true);
    const peer = await discoverPeer(networkUrl, {
      currentOrigin: externalOrigin,
      consent,
      fetcher,
    });
    const tools = await listPeerCapabilities(peer, {
      currentOrigin: externalOrigin,
      consent,
      fetcher,
    });
    expect(tools[0]?.name).toBe("run_market_intelligence");
    const response = await callPeerCapability(
      peer,
      "run_market_intelligence",
      {
        assetId: "btc-bitcoin",
        subject: "Bitcoin (BTC)",
        question: "Assess risk.",
      },
      { currentOrigin: externalOrigin, consent, fetcher },
    );
    expect(response).toHaveProperty("tools");
    const init = (
      fetcher as unknown as {
        mock: { calls: Array<[RequestInfo | URL, RequestInit?]> };
      }
    ).mock.calls.at(-1)?.[1] as RequestInit;
    const sent = JSON.parse(String(init.body)) as {
      params: Record<string, unknown>;
    };
    expect(init.credentials).toBe("omit");
    expect(init.headers).toMatchObject({
      "MCP-Protocol-Version": "2026-07-28",
      "Mcp-Method": "tools/call",
      "Mcp-Name": "run_market_intelligence",
    });
    expect(sent.params).not.toHaveProperty("sly_data");
    expect(sent.params).toMatchObject({ name: "run_market_intelligence" });
    expect(consent).not.toHaveBeenCalled();
  });

  it("applies a bounded timeout to MCP requests", async () => {
    const peer = await discoverPeer(networkUrl, {
      currentOrigin: externalOrigin,
      consent: () => true,
      fetcher: testFetch([]),
    });
    const hangingFetch = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(init.signal?.reason),
            { once: true },
          );
        }),
    ) as unknown as typeof fetch;
    const call = callPeerCapability(
      peer,
      "run_market_intelligence",
      { assetId: "btc-bitcoin", subject: "Bitcoin", question: "Review risk." },
      {
        currentOrigin: externalOrigin,
        consent: () => true,
        fetcher: hangingFetch,
        timeoutSignal: () => AbortSignal.timeout(20),
      },
    );
    await expect(call).rejects.toMatchObject({ name: "TimeoutError" });
  });

  it("fails clearly when a peer returns malformed JSON", async () => {
    const peer = await discoverPeer(networkUrl, {
      currentOrigin: externalOrigin,
      consent: () => true,
      fetcher: testFetch([]),
    });
    const malformed = vi.fn(
      async () => new Response("{", { status: 200 }),
    ) as unknown as typeof fetch;
    await expect(
      listPeerCapabilities(peer, {
        currentOrigin: externalOrigin,
        consent: () => true,
        fetcher: malformed,
      }),
    ).rejects.toThrow(/malformed JSON/);
  });
});
