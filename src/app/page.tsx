"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Check,
  Copy,
  Download,
  LineChart,
  Play,
  RefreshCw,
} from "lucide-react";
import EquityCurveSvg from "@/components/EquityCurveSvg";
import LpPlannerPanel, { type LpPoolOption } from "@/components/LpPlannerPanel";
import MonteCarloSvg from "@/components/MonteCarloSvg";
import PaperDeskPanel from "@/components/PaperDeskPanel";
import QuantGuideModal, { QUANT_TOUR_KEY, QuantGuideButton } from "@/components/QuantGuideModal";
import type { BacktestResult, StrategyType } from "@/lib/backtest-engine";

interface MarketTicker {
  id: string;
  symbol: string;
  name: string;
  category: string;
  priceUsd: number | null;
  change24h: number | null;
  volume24h: number | null;
}

interface BacktestApiResponse {
  asset: { id: string; symbol: string; name: string; category: string };
  days: number;
  feeBps: number;
  stopLossPct: number;
  takeProfitPct: number;
  source: string;
  result: BacktestResult;
  arena?: Array<{
    strategy: StrategyType;
    totalReturnPct: number;
    alphaPct: number;
    sharpeRatio: number;
    maxDrawdownPct: number;
    winRatePct: number;
    tradesCount: number;
  }>;
  error?: string;
}

const STRATEGIES: Array<{ id: StrategyType; label: string }> = [
  { id: "ema_cross", label: "EMA Crossover (5/14)" },
  { id: "rsi_reversion", label: "RSI Mean Reversion (14)" },
  { id: "breakout", label: "10-Bar Momentum Breakout" },
];

export default function HomePage() {
  const [coinId, setCoinId] = useState("solana");
  const [strategy, setStrategy] = useState<StrategyType>("ema_cross");
  const [days, setDays] = useState(90);
  const [capital, setCapital] = useState(10000);
  const [feeBps, setFeeBps] = useState(15);
  const [stopLossPct, setStopLossPct] = useState(8);
  const [takeProfitPct, setTakeProfitPct] = useState(18);

  const [loading, setLoading] = useState(false);
  const [btData, setBtData] = useState<BacktestApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [tickers, setTickers] = useState<MarketTicker[]>([]);
  const [pools, setPools] = useState<LpPoolOption[]>([]);

  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const runBacktestNow = useCallback(
    async (
      targetCoin = coinId,
      targetStrat = strategy,
      targetDays = days,
      targetCap = capital,
      targetFee = feeBps,
      targetSl = stopLossPct,
      targetTp = takeProfitPct
    ) => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams({
          coinId: targetCoin,
          strategy: targetStrat,
          days: String(targetDays),
          capital: String(targetCap),
          feeBps: String(targetFee),
          stopLossPct: String(targetSl),
          takeProfitPct: String(targetTp),
        });
        const res = await fetch(`/api/backtest?${qs.toString()}`);
        const json = (await res.json()) as BacktestApiResponse;
        if (!res.ok) {
          setError(json.error || "Backtest failed.");
        } else {
          setBtData(json);
        }
      } catch {
        setError("Network error while running backtest.");
      } finally {
        setLoading(false);
      }
    },
    [coinId, strategy, days, capital, feeBps, stopLossPct, takeProfitPct]
  );

  const loadMarkets = useCallback(async () => {
    try {
      const res = await fetch("/api/markets");
      if (res.ok) {
        const json = (await res.json()) as { tickers?: MarketTicker[]; pools?: LpPoolOption[] };
        if (Array.isArray(json.tickers)) setTickers(json.tickers);
        if (Array.isArray(json.pools)) setPools(json.pools);
      }
    } catch {
      // Keep previous market state
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        if (!window.localStorage.getItem(QUANT_TOUR_KEY)) {
          setTourOpen(true);
        }
      } catch {
        // Ignore storage errors
      }
    }
    loadMarkets();
    runBacktestNow("solana", "ema_cross", 90, 10000, 15, 8, 18);
    const timer = setInterval(loadMarkets, 30_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function exportTradesCsv() {
    if (!btData || btData.result.trades.length === 0 || typeof window === "undefined") return;
    const header = ["EntryDate", "ExitDate", "EntryPrice", "ExitPrice", "PnLPct", "PnLUSD", "ExitReason"].join(",");
    const rows = btData.result.trades.map((t) =>
      [
        new Date(t.entryTs).toISOString(),
        new Date(t.exitTs).toISOString(),
        t.entryPrice,
        t.exitPrice,
        t.pnlPct.toFixed(2),
        t.pnlUsd.toFixed(2),
        t.reason,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `geckoquant-${btData.asset.symbol.toLowerCase()}-${btData.result.strategy}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function copyStrategyBrief() {
    if (!btData) return;
    const r = btData.result;
    const text = [
      `GeckoQuant Backtest: ${btData.asset.symbol} (${btData.days}d · ${btData.result.strategy})`,
      `Strategy Return: ${r.totalReturnPct >= 0 ? "+" : ""}${r.totalReturnPct.toFixed(2)}% vs Buy & Hold: ${
        r.buyHoldReturnPct >= 0 ? "+" : ""
      }${r.buyHoldReturnPct.toFixed(2)}% (Alpha: ${r.alphaPct >= 0 ? "+" : ""}${r.alphaPct.toFixed(2)}%)`,
      `Sharpe: ${r.sharpeRatio.toFixed(2)} | Max Drawdown: -${r.maxDrawdownPct.toFixed(
        2
      )}% | Win Rate: ${r.winRatePct.toFixed(1)}% (${r.tradesCount} trades)`,
      `Risk Guards: ${btData.feeBps} bps fee/slippage · SL ${btData.stopLossPct}% · TP ${btData.takeProfitPct}%`,
      `Powered by CoinGecko API & GeckoTerminal`,
    ].join("\n");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const r = btData?.result;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#070a12] text-slate-100">
      {/* Ambient Cyber Grid & Gold/Cyan Glow */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="cyber-grid-bg absolute inset-0 opacity-75" />
        <div className="animate-float-slow absolute -left-32 -top-28 h-96 w-96 rounded-full bg-amber-500/12 blur-[125px]" />
        <div className="animate-float-slow absolute -right-32 top-1/3 h-96 w-96 rounded-full bg-cyan-500/10 blur-[130px]" />
      </div>

      {/* Header */}
      <header className="border-b border-slate-800/80 bg-[#0b101d]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-cyan-400 text-slate-950 shadow-lg shadow-amber-500/20">
              <LineChart className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">GeckoQuant</h1>
                <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                  Solana Quant Backtester & LP Risk Terminal
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Real CoinGecko historical backtests · Sharpe & Drawdown telemetry · DEX LP IL planner · Paper trading desk
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <a
              href="https://solguard-five.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-medium text-emerald-300 transition hover:bg-emerald-500/20 sm:inline-flex"
            >
              SolGuard ↗
            </a>
            <a
              href="https://solpulse-beta.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 font-medium text-cyan-300 transition hover:bg-cyan-500/20 sm:inline-flex"
            >
              SolPulse ↗
            </a>
            <a
              href="https://geckoscout.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 font-medium text-violet-300 transition hover:bg-violet-500/20 sm:inline-flex"
            >
              GeckoScout ↗
            </a>
            <QuantGuideButton
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
            />
          </div>
        </div>

        {/* Live Majors & Tokenized RWA Strip */}
        {tickers.length > 0 && (
          <div className="border-t border-slate-800/60 bg-slate-950/60">
            <div className="mx-auto flex max-w-[1680px] flex-wrap items-center gap-4 px-4 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-400">
                <Activity className="h-3.5 w-3.5 text-amber-400" /> Solana & RWA Feed:
              </span>
              {tickers.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setCoinId(t.id);
                    runBacktestNow(t.id, strategy, days, capital, feeBps, stopLossPct, takeProfitPct);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 transition hover:bg-slate-800"
                >
                  <span className="font-semibold text-white">{t.symbol}</span>
                  <span className="text-slate-300">
                    {t.priceUsd ? `$${t.priceUsd < 0.01 ? t.priceUsd.toFixed(6) : t.priceUsd.toFixed(2)}` : "—"}
                  </span>
                  {t.change24h !== null && (
                    <span className={t.change24h >= 0 ? "text-emerald-400" : "text-rose-400"}>
                      {t.change24h >= 0 ? "+" : ""}
                      {t.change24h.toFixed(1)}%
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1680px] space-y-6 px-4 py-6">
        {/* Backtest Configurator */}
        <div
          id="tour-quant-controls"
          className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl backdrop-blur"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-8">
            <div className="lg:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Asset (Solana & Tokenized RWA)</label>
              <select
                value={coinId}
                onChange={(e) => setCoinId(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              >
                {(tickers.length > 0
                  ? tickers
                  : [
                      { id: "solana", symbol: "SOL", name: "Solana", category: "Solana Major" },
                      { id: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter", category: "Solana DeFi" },
                      { id: "pax-gold", symbol: "PAXG", name: "PAX Gold (RWA)", category: "Tokenized RWA" },
                    ]
                ).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.symbol} — {t.name} ({t.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">Quant Strategy</label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as StrategyType)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              >
                {STRATEGIES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Lookback</label>
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              >
                <option value={30}>30 Days</option>
                <option value={90}>90 Days</option>
                <option value={180}>180 Days</option>
                <option value={365}>365 Days</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Capital ($)</label>
              <input
                type="number"
                min={100}
                step={1000}
                value={capital}
                onChange={(e) => setCapital(Math.max(100, Number(e.target.value) || 10000))}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Fee+Slip (bps) / SL%</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={feeBps}
                  onChange={(e) => setFeeBps(Math.max(0, Number(e.target.value) || 0))}
                  title="Fee + Slippage in bps"
                  className="w-1/2 rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white outline-none focus:border-amber-400"
                />
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={stopLossPct}
                  onChange={(e) => setStopLossPct(Math.max(0, Number(e.target.value) || 0))}
                  title="Stop-Loss %"
                  className="w-1/2 rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => runBacktestNow()}
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60"
              >
                {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                {loading ? "Running..." : "Run Backtest"}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Backtest KPIs & Equity Curve */}
        {btData && r && (
          <div id="tour-quant-chart" className="animate-fade-up space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Strategy Return</div>
                <div
                  className={`mt-1 text-xl font-bold ${
                    r.totalReturnPct >= 0 ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {r.totalReturnPct >= 0 ? "+" : ""}
                  {r.totalReturnPct.toFixed(2)}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Final: ${Math.round(r.finalEquity).toLocaleString("en-US")}
                </div>
              </div>

              <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Buy & Hold Benchmark</div>
                <div
                  className={`mt-1 text-xl font-bold ${
                    r.buyHoldReturnPct >= 0 ? "text-cyan-300" : "text-rose-300"
                  }`}
                >
                  {r.buyHoldReturnPct >= 0 ? "+" : ""}
                  {r.buyHoldReturnPct.toFixed(2)}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Alpha: {r.alphaPct >= 0 ? "+" : ""}
                  {r.alphaPct.toFixed(2)}%
                </div>
              </div>

              <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Sharpe Ratio</div>
                <div className="mt-1 text-xl font-bold text-amber-300">{r.sharpeRatio.toFixed(2)}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Risk-adjusted</div>
              </div>

              <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Max Drawdown</div>
                <div className="mt-1 text-xl font-bold text-rose-300">-{r.maxDrawdownPct.toFixed(2)}%</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Peak-to-trough</div>
              </div>

              <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Win Rate</div>
                <div className="mt-1 text-xl font-bold text-white">{r.winRatePct.toFixed(1)}%</div>
                <div className="mt-0.5 text-[11px] text-slate-400">{r.tradesCount} closed trades</div>
              </div>

              <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-4 backdrop-blur">
                <div className="text-[11px] uppercase tracking-wider text-slate-400">Profit Factor</div>
                <div className="mt-1 text-xl font-bold text-emerald-300">{r.profitFactor.toFixed(2)}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Gross win / loss</div>
              </div>
            </div>

            {/* Multi-Strategy Arena (Head-to-Head) */}
            {btData.arena && btData.arena.length > 0 && (
              <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">
                    Multi-Strategy Arena ({btData.asset.symbol} · {btData.days}d · Click to Switch)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    All 3 strategies tested with identical {btData.feeBps} bps fee & {btData.stopLossPct}% SL
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {btData.arena.map((row) => {
                    const isBest =
                      row.sharpeRatio ===
                      Math.max(...(btData.arena?.map((x) => x.sharpeRatio) || [row.sharpeRatio]));
                    const active = row.strategy === r.strategy;
                    return (
                      <button
                        key={row.strategy}
                        type="button"
                        onClick={() => {
                          setStrategy(row.strategy);
                          runBacktestNow(
                            coinId,
                            row.strategy,
                            days,
                            capital,
                            feeBps,
                            stopLossPct,
                            takeProfitPct
                          );
                        }}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? "border-amber-400/60 bg-amber-500/10"
                            : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-white">
                            {STRATEGIES.find((s) => s.id === row.strategy)?.label}
                          </span>
                          {isBest && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                              Top Sharpe
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-slate-300">
                          <span>
                            Return:{" "}
                            <strong className={row.totalReturnPct >= 0 ? "text-emerald-300" : "text-rose-300"}>
                              {row.totalReturnPct >= 0 ? "+" : ""}
                              {row.totalReturnPct.toFixed(1)}%
                            </strong>
                          </span>
                          <span>Sharpe: <strong className="text-amber-300">{row.sharpeRatio.toFixed(2)}</strong></span>
                          <span>MaxDD: <strong className="text-rose-300">-{row.maxDrawdownPct.toFixed(1)}%</strong></span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Equity Curve: {btData.asset.symbol} ({btData.days}d ·{" "}
                    {STRATEGIES.find((s) => s.id === r.strategy)?.label})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Gold = Strategy Equity (after {btData.feeBps} bps fee/slippage & {btData.stopLossPct}% SL) · Cyan = Buy & Hold
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={copyStrategyBrief}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Copied Brief" : "Copy Brief"}
                  </button>
                  <button
                    type="button"
                    onClick={exportTradesCsv}
                    disabled={r.trades.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-400/50 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-amber-300" /> Export CSV
                  </button>
                </div>
              </div>

              <EquityCurveSvg curve={r.equityCurve} initialCapital={r.initialCapital} />

              {r.trades.length > 0 && (
                <div className="mt-4 max-h-52 overflow-auto rounded-xl border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-950 text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Entry</th>
                        <th className="px-3 py-2">Exit</th>
                        <th className="px-3 py-2">Entry Price</th>
                        <th className="px-3 py-2">Exit Price</th>
                        <th className="px-3 py-2">Net PnL</th>
                        <th className="px-3 py-2">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {r.trades.slice(0, 20).map((t, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/35">
                          <td className="px-3 py-2 text-slate-300">
                            {new Date(t.entryTs).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </td>
                          <td className="px-3 py-2 text-slate-300">
                            {new Date(t.exitTs).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </td>
                          <td className="px-3 py-2 font-mono text-white">
                            ${t.entryPrice < 0.01 ? t.entryPrice.toFixed(6) : t.entryPrice.toFixed(2)}
                          </td>
                          <td className="px-3 py-2 font-mono text-white">
                            ${t.exitPrice < 0.01 ? t.exitPrice.toFixed(6) : t.exitPrice.toFixed(2)}
                          </td>
                          <td
                            className={`px-3 py-2 font-mono font-bold ${
                              t.pnlUsd >= 0 ? "text-emerald-300" : "text-rose-300"
                            }`}
                          >
                            {t.pnlUsd >= 0 ? "+" : ""}${t.pnlUsd.toFixed(2)} ({t.pnlPct >= 0 ? "+" : ""}
                            {t.pnlPct.toFixed(2)}%)
                          </td>
                          <td className="px-3 py-2 text-slate-300">{t.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Monte Carlo Risk Fan */}
        {btData && r && <MonteCarloSvg trades={r.trades} initialCapital={r.initialCapital} />}

        {/* LP Impermanent Loss & Paper Trading Desk */}
        <div className="grid gap-6 lg:grid-cols-2">
          <LpPlannerPanel pools={pools} />
          <PaperDeskPanel tickers={tickers} />
        </div>
      </main>

      <footer className="mt-12 border-t border-slate-800/80 bg-[#0b101d]/70 py-6">
        <div className="mx-auto flex max-w-[1680px] flex-col items-center justify-between gap-3 px-4 text-xs text-slate-400 sm:flex-row">
          <p>GeckoQuant — Solana quantitative backtester, LP risk planner & paper trading desk. Not financial advice.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-emerald-400 hover:underline"
            >
              Powered by CoinGecko API
            </a>
            <a
              href="https://www.geckoterminal.com"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-cyan-400 hover:underline"
            >
              On-chain data provided by GeckoTerminal
            </a>
          </div>
        </div>
      </footer>

      <QuantGuideModal
        open={tourOpen}
        step={tourStep}
        onClose={() => {
          setTourOpen(false);
          if (typeof window !== "undefined") {
            try {
              window.localStorage.setItem(QUANT_TOUR_KEY, "1");
            } catch {
              // Ignore
            }
          }
        }}
        onStepChange={(s) => setTourStep(s)}
      />
    </div>
  );
}
