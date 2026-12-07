import { z } from "zod";

const usdQuoteSchema = z.object({
  price: z.number().finite(),
  market_cap: z.number().finite().nullable(),
  volume_24h: z.number().finite().nullable(),
  percent_change_24h: z.number().finite().nullable(),
  volume_24h_change_24h: z.number().finite().nullable().optional(),
});

const tickerSchema = z.object({
  id: z.string(),
  name: z.string(),
  symbol: z.string(),
  rank: z.number().int().nonnegative(),
  last_updated: z.iso.datetime(),
  quotes: z.object({ USD: usdQuoteSchema }),
});

export const marketAssetSchema = z.object({
  id: z.string(),
  name: z.string(),
  symbol: z.string(),
  rank: z.number().int().nonnegative(),
  observedAt: z.iso.datetime(),
  priceUsd: z.number().finite(),
  marketCapUsd: z.number().finite().nullable(),
  volume24hUsd: z.number().finite().nullable(),
  change24hPercent: z.number().finite().nullable(),
  volumeChange24hPercent: z.number().finite().nullable(),
});

export const marketSnapshotSchema = z.object({
  source: z.literal("CoinPaprika"),
  fetchedAt: z.iso.datetime(),
  assets: z.array(marketAssetSchema),
});

export type MarketAsset = z.infer<typeof marketAssetSchema>;
export type MarketSnapshot = z.infer<typeof marketSnapshotSchema>;

export class MarketProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MarketProviderError";
  }
}

export async function fetchMarketSnapshot(): Promise<MarketSnapshot> {
  let response: Response;
  try {
    response = await fetch(
      "https://api.coinpaprika.com/v1/tickers?quotes=USD",
      {
        headers: { Accept: "application/json" },
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(7_000),
      },
    );
  } catch {
    throw new MarketProviderError(
      "CoinPaprika could not be reached. Try again shortly.",
    );
  }

  if (!response.ok) {
    throw new MarketProviderError(
      response.status === 429
        ? "CoinPaprika rate limit reached. Try again later."
        : `CoinPaprika returned HTTP ${response.status}. Try again shortly.`,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new MarketProviderError(
      "CoinPaprika returned an unreadable response.",
    );
  }

  const parsed = z.array(tickerSchema).safeParse(payload);
  if (!parsed.success) {
    throw new MarketProviderError(
      "CoinPaprika returned market data in an unexpected format.",
    );
  }

  const assets = parsed.data
    .filter((ticker) => ticker.rank > 0)
    .sort((left, right) => left.rank - right.rank)
    .slice(0, 100)
    .map((ticker) => ({
      id: ticker.id,
      name: ticker.name,
      symbol: ticker.symbol.toUpperCase(),
      rank: ticker.rank,
      observedAt: ticker.last_updated,
      priceUsd: ticker.quotes.USD.price,
      marketCapUsd: ticker.quotes.USD.market_cap,
      volume24hUsd: ticker.quotes.USD.volume_24h,
      change24hPercent: ticker.quotes.USD.percent_change_24h,
      volumeChange24hPercent: ticker.quotes.USD.volume_24h_change_24h ?? null,
    }));

  if (assets.length === 0)
    throw new MarketProviderError("CoinPaprika returned no ranked assets.");

  return marketSnapshotSchema.parse({
    source: "CoinPaprika",
    fetchedAt: new Date().toISOString(),
    assets,
  });
}
