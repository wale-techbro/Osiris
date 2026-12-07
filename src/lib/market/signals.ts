import type { MarketAsset } from "./provider";

export interface MarketSignal {
  id: string;
  assetId: string;
  assetName: string;
  symbol: string;
  kind: "price_move" | "volume_spike";
  direction: "up" | "down";
  measuredValue: number;
  unit: "%";
  observedAt: string;
  ruleId: string;
  title: string;
}

export function detectMarketSignals(
  assets: readonly MarketAsset[],
): MarketSignal[] {
  const signals: MarketSignal[] = [];
  for (const asset of assets) {
    const change = asset.change24hPercent;
    if (change !== null && Math.abs(change) >= 5) {
      signals.push({
        id: `${asset.id}-price-${asset.observedAt}`,
        assetId: asset.id,
        assetName: asset.name,
        symbol: asset.symbol,
        kind: "price_move",
        direction: change >= 0 ? "up" : "down",
        measuredValue: change,
        unit: "%",
        observedAt: asset.observedAt,
        ruleId: "absolute-24h-price-change-gte-5pct-v1",
        title: `${change >= 0 ? "Sharp rise" : "Sharp decline"} · ${asset.symbol}`,
      });
    }

    const volumeChange = asset.volumeChange24hPercent;
    if (volumeChange !== null && Math.abs(volumeChange) >= 50) {
      signals.push({
        id: `${asset.id}-volume-${asset.observedAt}`,
        assetId: asset.id,
        assetName: asset.name,
        symbol: asset.symbol,
        kind: "volume_spike",
        direction: volumeChange >= 0 ? "up" : "down",
        measuredValue: volumeChange,
        unit: "%",
        observedAt: asset.observedAt,
        ruleId: "absolute-24h-volume-change-gte-50pct-v1",
        title: `${volumeChange >= 0 ? "Volume expansion" : "Volume contraction"} · ${asset.symbol}`,
      });
    }
  }

  return signals.sort(
    (left, right) =>
      Math.abs(right.measuredValue) - Math.abs(left.measuredValue),
  );
}
