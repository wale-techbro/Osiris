import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchMarketSnapshot, MarketProviderError } from "./provider";

afterEach(() => vi.unstubAllGlobals());

describe("fetchMarketSnapshot", () => {
  it("validates and normalizes provider tickers", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json([
          {
            id: "btc-bitcoin",
            name: "Bitcoin",
            symbol: "btc",
            rank: 1,
            last_updated: "2026-12-07T08:00:00Z",
            quotes: {
              USD: {
                price: 90000,
                market_cap: 1_700_000_000_000,
                volume_24h: 25_000_000_000,
                percent_change_24h: 4.5,
                volume_24h_change_24h: 55,
              },
            },
          },
        ]),
      ),
    );

    const snapshot = await fetchMarketSnapshot();
    expect(snapshot.source).toBe("CoinPaprika");
    expect(snapshot.assets[0]).toMatchObject({
      id: "btc-bitcoin",
      symbol: "BTC",
      priceUsd: 90000,
      volumeChange24hPercent: 55,
    });
  });

  it("fails closed on an invalid provider payload", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({})));
    await expect(fetchMarketSnapshot()).rejects.toBeInstanceOf(
      MarketProviderError,
    );
  });

  it("surfaces provider rate limits", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 429 })),
    );
    await expect(fetchMarketSnapshot()).rejects.toThrow(/rate limit/i);
  });
});
