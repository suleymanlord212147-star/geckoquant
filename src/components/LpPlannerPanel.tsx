"use client";

import React, { useMemo, useState } from "react";
import { Layers, ShieldAlert } from "lucide-react";

export interface LpPoolOption {
  address: string;
  name: string;
  dex: string;
  liquidityUsd: number;
  volume24hUsd: number;
  change24hPct: number;
  estFeeAprPct: number;
}

const SCENARIO_MOVES = [-50, -25, 0, 25, 50, 100, 200];

function calcImpermanentLossPct(priceRatio: number): number {
  if (priceRatio <= 0) return -100;
  const il = (2 * Math.sqrt(priceRatio)) / (1 + priceRatio) - 1;
  return il * 100;
}

export default function LpPlannerPanel({ pools }: { pools: LpPoolOption[] }) {
  const [selectedAddr, setSelectedAddr] = useState<string>(pools[0]?.address || "");
  const [depositUsd, setDepositUsd] = useState<number>(5000);
  const [holdDays, setHoldDays] = useState<number>(30);

  const selected = useMemo(
    () => pools.find((p) => p.address === selectedAddr) || pools[0] || null,
    [pools, selectedAddr]
  );

  const scenarios = useMemo(() => {
    const apr = selected?.estFeeAprPct ?? 35;
    const feeEarnedUsd = depositUsd * (apr / 100) * (holdDays / 365);
    return SCENARIO_MOVES.map((movePct) => {
      const ratio = 1 + movePct / 100;
      const ilPct = calcImpermanentLossPct(ratio);
      const hodlValue = depositUsd * (0.5 + 0.5 * ratio);
      const lpValueNoFee = hodlValue * (1 + ilPct / 100);
      const netLpValue = lpValueNoFee + feeEarnedUsd;
      const netVsHodlUsd = netLpValue - hodlValue;
      return {
        movePct,
        ilPct,
        feeEarnedUsd,
        hodlValue,
        netLpValue,
        netVsHodlUsd,
      };
    });
  }, [selected, depositUsd, holdDays]);

  return (
    <div
      id="tour-quant-lp"
      className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-emerald-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Solana LP Impermanent Loss vs. Fee Yield Planner
            </h3>
            <p className="text-xs text-slate-400">
              Models 50/50 AMM Impermanent Loss against live GeckoTerminal pool fee APR across price shocks.
            </p>
          </div>
        </div>
        {selected && (
          <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-300">
            Est. Fee APR: {selected.estFeeAprPct.toFixed(1)}% ({selected.dex})
          </span>
        )}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Live Solana Pool</label>
          <select
            value={selected?.address || ""}
            onChange={(e) => setSelectedAddr(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
          >
            {pools.map((p) => (
              <option key={p.address} value={p.address}>
                {p.name} ({p.dex} · {p.estFeeAprPct}% APR)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">LP Position Size ($)</label>
          <input
            type="number"
            min={100}
            step={500}
            value={depositUsd}
            onChange={(e) => setDepositUsd(Math.max(100, Number(e.target.value) || 5000))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Holding Horizon (Days)</label>
          <input
            type="number"
            min={1}
            max={365}
            value={holdDays}
            onChange={(e) => setHoldDays(Math.min(365, Math.max(1, Number(e.target.value) || 30)))}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-400"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950/90 text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-3 py-2.5">Token Price Shock</th>
              <th className="px-3 py-2.5">Impermanent Loss</th>
              <th className="px-3 py-2.5">Est. Fees ({holdDays}d)</th>
              <th className="px-3 py-2.5">HODL Value</th>
              <th className="px-3 py-2.5">Net LP Value</th>
              <th className="px-3 py-2.5">LP vs. HODL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {scenarios.map((s) => (
              <tr key={s.movePct} className="hover:bg-slate-800/35">
                <td className="px-3 py-2 font-semibold text-white">
                  {s.movePct > 0 ? `+${s.movePct}%` : `${s.movePct}%`}
                </td>
                <td className="px-3 py-2 font-mono text-rose-300">{s.ilPct.toFixed(2)}%</td>
                <td className="px-3 py-2 font-mono text-emerald-300">
                  +${s.feeEarnedUsd.toFixed(0)}
                </td>
                <td className="px-3 py-2 font-mono text-slate-300">
                  ${Math.round(s.hodlValue).toLocaleString("en-US")}
                </td>
                <td className="px-3 py-2 font-mono font-semibold text-white">
                  ${Math.round(s.netLpValue).toLocaleString("en-US")}
                </td>
                <td
                  className={`px-3 py-2 font-mono font-bold ${
                    s.netVsHodlUsd >= 0 ? "text-emerald-300" : "text-amber-300"
                  }`}
                >
                  {s.netVsHodlUsd >= 0 ? "+" : ""}${Math.round(s.netVsHodlUsd).toLocaleString("en-US")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
        <span>
          Fee APR is estimated from live 24h DEX volume × 0.25% fee tier ÷ pool liquidity. Sharp ±50% moves create IL that requires sufficient holding days to break even.
        </span>
      </div>
    </div>
  );
}
