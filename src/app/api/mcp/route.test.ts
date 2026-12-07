import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  return { runInvestigation: vi.fn() };
});

vi.mock("@/lib/agents/investigation", () => ({
  runInvestigation: mocks.runInvestigation,
}));

import { OPTIONS, POST } from "./route";

function makeRequest(body: string, headers: Record<string, string> = {}) {
  return new Request("https://osiris.example/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body,
  });
}

function modernRequest(
  method: string,
  params: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  const version = "2026-07-28";
  return makeRequest(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: { "io.modelcontextprotocol/protocolVersion": version },
      },
    }),
    {
      "MCP-Protocol-Version": version,
      "Mcp-Method": method,
      ...(method === "tools/call" ? { "Mcp-Name": String(params.name) } : {}),
      ...headers,
    },
  );
}

describe("Osiris MCP Streamable HTTP endpoint", () => {
  beforeEach(() => mocks.runInvestigation.mockReset());

  it("enables public CORS for peer browsers", async () => {
    const response = OPTIONS();
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("returns machine-readable MCP tools with a bounded input schema", async () => {
    const response = await POST(modernRequest("tools/list", {}));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.result.tools[0]).toMatchObject({
      name: "run_market_intelligence",
      annotations: { readOnlyHint: true, destructiveHint: false },
    });
    expect(body.result.tools[0].inputSchema.required).toEqual([
      "assetId",
      "subject",
      "question",
    ]);
    expect(
      body.result.tools.map((tool: { name: string }) => tool.name),
    ).not.toContain("place_order");
  });

  it("rejects malformed JSON and oversized inputs", async () => {
    const malformed = await POST(makeRequest("{"));
    expect(malformed.status).toBe(400);
    expect((await malformed.json()).error.code).toBe(-32700);

    const oversized = await POST(makeRequest(" ".repeat(8_193)));
    expect(oversized.status).toBe(413);
  });

  it("rejects header/body mismatches and malformed tool requests", async () => {
    const mismatch = await POST(
      modernRequest("tools/list", {}, { "Mcp-Method": "tools/call" }),
    );
    expect(mismatch.status).toBe(400);
    expect((await mismatch.json()).error.code).toBe(-32020);

    const badArgs = await POST(
      modernRequest("tools/call", {
        name: "run_market_intelligence",
        arguments: { assetId: "**", subject: "x", question: "no" },
      }),
    );
    expect(badArgs.status).toBe(200);
    expect((await badArgs.json()).error.code).toBe(-32602);
    expect(mocks.runInvestigation).not.toHaveBeenCalled();
  });

  it("returns structured, attributable investigation results", async () => {
    const report = {
      report: {
        id: "cde85036-036e-4bb4-9a63-7a3b2581f616",
        subject: "Bitcoin (BTC)",
        market: "Cryptocurrency · USD",
        signalTitle: "Routine 24-hour review · BTC",
        observedEvent: "Provider observation at 2026-12-07T00:00:00.000Z.",
        summary: "A bounded report.",
        generatedAt: "2026-12-07T00:00:01.000Z",
        confidence: 0.55,
        confidenceRationale: "Evidence coverage only.",
        status: "partial",
        findings: [],
        evidence: [
          {
            id: "tick-1",
            claim: "Provider-reported price observation.",
            sourceName: "CoinPaprika",
            sourceUrl: "https://api.coinpaprika.com/v1/tickers/btc-bitcoin",
            observedAt: "2026-12-07T00:00:00.000Z",
          },
        ],
        risks: [],
        limitations: ["Independent event feed unavailable."],
      },
      trace: [],
      executionMode: "deterministic",
      persistence: "browser_only",
    };
    mocks.runInvestigation.mockResolvedValue(report);
    const response = await POST(
      modernRequest("tools/call", {
        name: "run_market_intelligence",
        arguments: {
          assetId: "btc-bitcoin",
          subject: "Bitcoin (BTC)",
          question: "Review current conditions.",
        },
      }),
    );
    const result = (await response.json()).result;
    expect(result.structuredContent).toEqual(report);
    expect(
      JSON.parse(result.content[0].text).report.evidence[0].sourceUrl,
    ).toContain("coinpaprika.com");
  });
});
