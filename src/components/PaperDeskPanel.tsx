"use client";

import React, { useEffect, useState } from "react";
import { Calculator, PlusCircle, Trash2 } from "lucide-react";

interface MarketTicker {
  id: string;
  symbol: string;
  name: string;
  priceUsd: number | null;
}

interface PaperPosition {
  id: string;
  coinId: string;
  symbol: string;
  entryPrice: number;
  sizeUsd: number;
  stopPrice: number;
  targetPrice: number;
  openedAt: string;
}

const STORAGE_KEY = "geckoquant_paper_positions_v1";

export default function PaperDeskPanel({ tickers }: { tickers: MarketTicker[] }) {
  const [accountUsd, setAccountUsd] = useState(10000);
  const [riskPct, setRiskPct] = useState(2);
  const [selectedId, setSelectedId] = useState(tickers[0]?.id || "solana");
  const [stopPct, setStopPct] = useState(6);
  const [targetPct, setTargetPct] = useState(15);
  const [positions, setPositions] = useState<PaperPosition[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setPositions(JSON.parse(saved));
    } catch {
      // Ignore storage errors
    }
  }, []);

  function savePositions(next: PaperPosition[]) {
    setPositions(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
    }
  }

  const activeAsset = tickers.find((t) => t.id === selectedId) || tickers[0] || null;
  const spotPrice = activeAsset?.priceUsd || 0;
  const maxRiskUsd = (accountUsd * riskPct) / 100;
  const recommendedSizeUsd = stopPct > 0 ? Math.min(accountUsd, maxRiskUsd / (stopPct / 100)) : 0;
  const rrRatio = stopPct > 0 ? targetPct / stopPct : 0;

  function openPaperTrade() {
    if (!activeAsset || !spotPrice) return;
    const pos: PaperPosition = {
      id: `${Date.now()}`,
      coinId: activeAsset.id,
      symbol: activeAsset.symbol,
      entryPrice: spotPrice,
      sizeUsd: Math.round(recommendedSizeUsd),
      stopPrice: spotPrice * (1 - stopPct / 100),
      targetPrice: spotPrice * (1 + targetPct / 100),
      openedAt: new Date().toISOString(),
    };
    savePositions([pos, ...positions].slice(0, 10));
  }

  return (
    <div
      id="tour-quant-paper"
      className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-cyan-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Risk-Managed Position Sizer & Paper Trading Desk
            </h3>
            <p className="text-xs text-slate-400">
              Fixed-fractional risk sizing + persistent paper positions marked to live CoinGecko spot prices.
            </p>
          </div>
        </div>
        <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300">
          R:R {rrRatio.toFixed(2)}x · Max Risk ${maxRiskUsd.toFixed(0)}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-5">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Asset</label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
          >
            {tickers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.symbol} ({t.priceUsd ? `$${t.priceUsd < 0.01 ? t.priceUsd.toFixed(6) : t.priceUsd.toFixed(2)}` : "—"})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Account ($)</label>
          <input
            type="number"
            min={100}
            step={500}
            value={accountUsd}
            onChange={(e) => setAccountUsd(Math.max(100, Number(e.target.value) || 10000))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Risk / Trade (%)</label>
          <input
            type="number"
            min={0.5}
            max={10}
            step={0.5}
            value={riskPct}
            onChange={(e) => setRiskPct(Math.min(10, Math.max(0.5, Number(e.target.value) || 2)))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Stop-Loss (%)</label>
          <input
            type="number"
            min={1}
            max={40}
            value={stopPct}
            onChange={(e) => setStopPct(Math.min(40, Math.max(1, Number(e.target.value) || 6)))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Take-Profit (%)</label>
          <input
            type="number"
            min={2}
            max={100}
            value={targetPct}
            onChange={(e) => setTargetPct(Math.min(100, Math.max(2, Number(e.target.value) || 15)))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-400"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
        <div className="flex flex-wrap gap-4">
          <span>
            Recommended Position:{" "}
            <strong className="text-amber-300">
              ${Math.round(recommendedSizeUsd).toLocaleString("en-US")}
            </strong>
          </span>
          <span>
            Stop Price:{" "}
            <strong className="text-rose-300">
              ${spotPrice > 0 ? (spotPrice * (1 - stopPct / 100)).toFixed(spotPrice < 0.01 ? 6 : 2) : "—"}
            </strong>
          </span>
          <span>
            Target Price:{" "}
            <strong className="text-emerald-300">
              ${spotPrice > 0 ? (spotPrice * (1 + targetPct / 100)).toFixed(spotPrice < 0.01 ? 6 : 2) : "—"}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={openPaperTrade}
          disabled={!spotPrice}
          className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-50"
        >
          <PlusCircle className="h-3.5 w-3.5" /> Open Paper Long
        </button>
      </div>

      {positions.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Paper Positions ({positions.length})
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {positions.map((pos) => {
              const live = tickers.find((t) => t.id === pos.coinId)?.priceUsd ?? pos.entryPrice;
              const pnlPct = ((live - pos.entryPrice) / pos.entryPrice) * 100;
              const pnlUsd = (pos.sizeUsd * pnlPct) / 100;
              return (
                <div
                  key={pos.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {pos.symbol} · ${pos.sizeUsd.toLocaleString("en-US")}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Entry ${pos.entryPrice < 0.01 ? pos.entryPrice.toFixed(6) : pos.entryPrice.toFixed(2)} · Stop $
                      {pos.stopPrice < 0.01 ? pos.stopPrice.toFixed(6) : pos.stopPrice.toFixed(2)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right font-mono">
                      <div className={pnlUsd >= 0 ? "font-bold text-emerald-300" : "font-bold text-rose-300"}>
                        {pnlUsd >= 0 ? "+" : ""}${pnlUsd.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(2)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => savePositions(positions.filter((p) => p.id !== pos.id))}
                      title="Close paper position"
                      className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
