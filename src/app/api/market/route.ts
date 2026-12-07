import { NextResponse } from "next/server";
import {
  fetchMarketSnapshot,
  MarketProviderError,
} from "@/lib/market/provider";

export const revalidate = 300;

export async function GET() {
  try {
    return NextResponse.json(await fetchMarketSnapshot(), {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    const message =
      error instanceof MarketProviderError
        ? error.message
        : "The market data service is temporarily unavailable.";
    return NextResponse.json(
      { error: message, provider: "CoinPaprika" },
      { status: 503, headers: { "Retry-After": "60" } },
    );
  }
}
