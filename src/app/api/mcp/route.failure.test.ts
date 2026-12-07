import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

afterEach(() => vi.unstubAllGlobals());

describe("MCP market failure reporting", () => {
  it("returns an MCP error and actual failed stage trace when the provider times out", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network unavailable");
      }),
    );
    const request = new Request("https://osiris.example/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "MCP-Protocol-Version": "2025-11-25",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 8,
        method: "tools/call",
        params: {
          name: "run_market_intelligence",
          arguments: {
            assetId: "btc-bitcoin",
            subject: "Bitcoin",
            question: "Review the current conditions.",
          },
        },
      }),
    });
    const response = await POST(request);
    const result = (await response.json()).result;
    expect(response.status).toBe(200);
    expect(result.isError).toBe(true);
    const reported = JSON.parse(result.content[0].text);
    expect(reported.error).toMatch(/CoinPaprika could not be reached/);
    expect(reported.trace).toHaveLength(1);
    expect(reported.trace[0]).toMatchObject({
      role: "market_scout",
      status: "failed",
    });
    expect(result).not.toHaveProperty("structuredContent");
  });
});
