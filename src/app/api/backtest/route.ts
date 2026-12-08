import { NextRequest, NextResponse } from "next/server";
import { fetchCoinGeckoJson, QUANT_ASSETS } from "@/lib/coingecko";
import { runBacktest, type StrategyType } from "@/lib/backtest-engine";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const coinId = searchParams.get("coinId")?.trim() || "solana";
    const days = Math.min(365, Math.max(7, Number(searchParams.get("days") || 90)));
    const strategy = (searchParams.get("strategy")?.trim() || "ema_cross") as StrategyType;
    const capital = Math.min(1_000_000, Math.max(100, Number(searchParams.get("capital") || 10_000)));
    const feeBps = Math.min(200, Math.max(0, Number(searchParams.get("feeBps") || 15)));
    const stopLossPct = Math.min(50, Math.max(0, Number(searchParams.get("stopLossPct") || 8)));
    const takeProfitPct = Math.min(200, Math.max(0, Number(searchParams.get("takeProfitPct") || 18)));

    const asset = QUANT_ASSETS.find((a) => a.id === coinId) || QUANT_ASSETS[0];
    const { data, source } = await fetchCoinGeckoJson<{ prices?: [number, number][] }>(
      `/coins/${encodeURIComponent(asset.id)}/market_chart?vs_currency=usd&days=${days}`,
      60
    );

    const rawPrices = Array.isArray(data.prices) ? data.prices : [];
    // Downsample evenly if too many points (> 180) to keep SVG crisp
    const step = Math.max(1, Math.floor(rawPrices.length / 160));
    const points = rawPrices
      .filter((_, idx) => idx % step === 0 || idx === rawPrices.length - 1)
      .map(([ts, price]) => ({ ts, price }));

    if (points.length < 15) {
      return NextResponse.json({ error: "Insufficient historical price points." }, { status: 400 });
    }

    const result = runBacktest(points, {
      strategy,
      initialCapital: capital,
      feeBps,
      stopLossPct,
      takeProfitPct,
    });

    const arena = (["ema_cross", "rsi_reversion", "breakout"] as StrategyType[]).map((strat) => {
      const r = runBacktest(points, {
        strategy: strat,
        initialCapital: capital,
        feeBps,
        stopLossPct,
        takeProfitPct,
      });
      return {
        strategy: strat,
        totalReturnPct: r.totalReturnPct,
        alphaPct: r.alphaPct,
        sharpeRatio: r.sharpeRatio,
        maxDrawdownPct: r.maxDrawdownPct,
        winRatePct: r.winRatePct,
        tradesCount: r.tradesCount,
      };
    });

    return NextResponse.json({
      asset,
      days,
      feeBps,
      stopLossPct,
      takeProfitPct,
      source,
      result,
      arena,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Backtest failed" },
      { status: 500 }
    );
  }
}
