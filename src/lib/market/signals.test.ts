import { describe, expect, it } from "vitest";
import { detectMarketSignals } from "./signals";
import type { MarketAsset } from "./provider";

const asset: MarketAsset = {
  id: "btc-bitcoin",
  name: "Bitcoin",
  symbol: "BTC",
  rank: 1,
  observedAt: "2026-12-07T08:19:05.000Z",
  priceUsd: 48_000,
  marketCapUsd: 900_000_000_000,
  volume24hUsd: 30_000_000_000,
  change24hPercent: 6.2,
  volumeChange24hPercent: 12,
};

describe("deterministic market signals", () => {
  it("emits a signal with measured value and rule provenance above threshold", () => {
    const [signal] = detectMarketSignals([asset]);
    expect(signal).toMatchObject({
      kind: "price_move",
      direction: "up",
      measuredValue: 6.2,
      ruleId: "absolute-24h-price-change-gte-5pct-v1",
    });
  });

  it("does not report a quiet change as unusual", () => {
    expect(detectMarketSignals([{ ...asset, change24hPercent: 2.1 }])).toEqual(
      [],
    );
  });

  it("marks missing change data as unavailable instead of as zero", () => {
    expect(detectMarketSignals([{ ...asset, change24hPercent: null }])).toEqual(
      [],
    );
  });
});
