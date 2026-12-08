import { NextResponse } from "next/server";
import { fetchCoinGeckoJson, fetchOnchainJson, QUANT_ASSETS } from "@/lib/coingecko";

interface SimplePriceItem {
  usd?: number;
  usd_24h_change?: number;
  usd_24h_vol?: number;
}

interface PoolItem {
  id: string;
  attributes?: {
    address?: string;
    name?: string;
    reserve_in_usd?: string;
    volume_usd?: { h24?: string };
    price_change_percentage?: { h24?: string };
  };
  relationships?: {
    dex?: { data?: { id?: string } };
  };
}

export async function GET() {
  try {
    const ids = QUANT_ASSETS.map((a) => a.id).join(",");
    const [priceRes, poolsRes] = await Promise.allSettled([
      fetchCoinGeckoJson<Record<string, SimplePriceItem>>(
        `/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`,
        30
      ),
      fetchOnchainJson<{ data?: PoolItem[] }>(`/networks/solana/pools?page=1`, 30),
    ]);

    const tickers = QUANT_ASSETS.map((a) => {
      const p = priceRes.status === "fulfilled" ? priceRes.value.data[a.id] : undefined;
      return {
        ...a,
        priceUsd: p?.usd ?? null,
        change24h: p?.usd_24h_change ?? null,
        volume24h: p?.usd_24h_vol ?? null,
      };
    });

    const pools =
      poolsRes.status === "fulfilled" && Array.isArray(poolsRes.value.data?.data)
        ? poolsRes.value.data.data.slice(0, 10).map((pool) => {
            const liq = Number(pool.attributes?.reserve_in_usd || 0);
            const vol24 = Number(pool.attributes?.volume_usd?.h24 || 0);
            const estFeeApr = liq > 0 ? Math.min(450, ((vol24 * 0.0025 * 365) / liq) * 100) : 0;
            return {
              address: pool.attributes?.address || pool.id,
              name: pool.attributes?.name || "Solana Pool",
              dex: pool.relationships?.dex?.data?.id || "solana-dex",
              liquidityUsd: liq,
              volume24hUsd: vol24,
              change24hPct: Number(pool.attributes?.price_change_percentage?.h24 || 0),
              estFeeAprPct: Number(estFeeApr.toFixed(1)),
            };
          })
        : [];

    return NextResponse.json({
      tickers,
      pools,
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load market telemetry" },
      { status: 500 }
    );
  }
}
