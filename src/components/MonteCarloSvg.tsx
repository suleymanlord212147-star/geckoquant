"use client";

import React, { useMemo } from "react";
import { Sparkles } from "lucide-react";
import type { BacktestTrade } from "@/lib/backtest-engine";

export default function MonteCarloSvg({
  trades,
  initialCapital,
}: {
  trades: BacktestTrade[];
  initialCapital: number;
}) {
  const sim = useMemo(() => {
    const returns = trades.map((t) => t.pnlPct / 100);
    if (returns.length < 2) return null;

    const steps = 24;
    const pathsCount = 400;
    const allPaths: number[][] = [];

    // Deterministic LCG PRNG so SSR/CSR & re-renders stay stable
    let seed = 133742;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let p = 0; p < pathsCount; p++) {
      const path = [initialCapital];
      let eq = initialCapital;
      for (let s = 1; s <= steps; s++) {
        const pick = returns[Math.floor(rand() * returns.length)];
        eq = Math.max(1, eq * (1 + pick));
        path.push(eq);
      }
      allPaths.push(path);
    }

    const p5: number[] = [];
    const p50: number[] = [];
    const p95: number[] = [];
    for (let s = 0; s <= steps; s++) {
      const col = allPaths.map((pt) => pt[s]).sort((a, b) => a - b);
      p5.push(col[Math.floor(col.length * 0.05)]);
      p50.push(col[Math.floor(col.length * 0.5)]);
      p95.push(col[Math.floor(col.length * 0.95)]);
    }

    const finals = allPaths.map((pt) => pt[steps]);
    const drawdownBelowHalf = finals.filter((v) => v < initialCapital * 0.7).length;
    const riskOfDrawdownPct = (drawdownBelowHalf / pathsCount) * 100;

    return { steps, p5, p50, p95, riskOfDrawdownPct };
  }, [trades, initialCapital]);

  if (!sim) return null;

  const w = 960;
  const h = 190;
  const padL = 64;
  const padR = 20;
  const padT = 16;
  const padB = 24;
  const iw = w - padL - padR;
  const ih = h - padT - padB;

  const allVals = [...sim.p5, ...sim.p95];
  const minV = Math.min(...allVals) * 0.95;
  const maxV = Math.max(...allVals) * 1.05;
  const sp = Math.max(1, maxV - minV);

  const xAt = (i: number) => padL + (i / sim.steps) * iw;
  const yAt = (v: number) => padT + ih - ((v - minV) / sp) * ih;

  const path95 = sim.p95.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  const path50 = sim.p50.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  const path5 = sim.p5.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
  const fanArea = `${path95} ${[...sim.p5]
    .reverse()
    .map((v, idx) => `L${xAt(sim.steps - idx).toFixed(1)},${yAt(v).toFixed(1)}`)
    .join(" ")} Z`;

  return (
    <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <div>
            <h3 className="text-sm font-semibold text-white">
              Monte Carlo Forward Risk Fan (400 Bootstrap Trade Paths · Next 24 Trades)
            </h3>
            <p className="text-xs text-slate-400">
              Resamples real backtest trade returns to stress-test P5 downside, P50 median, and P95 upside equity.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
            P95: ${Math.round(sim.p95[sim.steps]).toLocaleString("en-US")}
          </span>
          <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-300">
            Median: ${Math.round(sim.p50[sim.steps]).toLocaleString("en-US")}
          </span>
          <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300">
            &gt;30% DD Risk: {sim.riskOfDrawdownPct.toFixed(1)}%
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="h-48 w-full select-none">
        {[0, 0.5, 1].map((t) => {
          const val = minV + t * sp;
          const y = yAt(val);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="rgba(51,65,85,0.45)" strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                ${Math.round(val).toLocaleString("en-US")}
              </text>
            </g>
          );
        })}

        <path d={fanArea} fill="rgba(245, 158, 11, 0.12)" />
        <path d={path95} fill="none" stroke="#34d399" strokeWidth="1.8" strokeDasharray="4 3" />
        <path d={path50} fill="none" stroke="#fbbf24" strokeWidth="2.5" />
        <path d={path5} fill="none" stroke="#fb7185" strokeWidth="1.8" strokeDasharray="4 3" />

        <text x={xAt(0)} y={h - 4} className="fill-slate-400 text-[10px]">
          Trade 0
        </text>
        <text x={xAt(sim.steps)} y={h - 4} textAnchor="end" className="fill-slate-400 text-[10px]">
          +24 Trades Forward
        </text>
      </svg>
    </div>
  );
}
