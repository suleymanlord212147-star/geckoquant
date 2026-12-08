"use client";

import React, { useState } from "react";
import type { EquityPoint } from "@/lib/backtest-engine";

export default function EquityCurveSvg({
  curve,
  initialCapital,
}: {
  curve: EquityPoint[];
  initialCapital: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (curve.length < 2) return null;

  const width = 960;
  const height = 260;
  const padL = 64;
  const padR = 20;
  const padT = 20;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const allVals = curve.flatMap((c) => [c.strategyEquity, c.hodlEquity]);
  const minVal = Math.min(...allVals) * 0.97;
  const maxVal = Math.max(...allVals) * 1.03;
  const span = Math.max(1, maxVal - minVal);

  const xFor = (i: number) => padL + (i / (curve.length - 1)) * innerW;
  const yFor = (v: number) => padT + innerH - ((v - minVal) / span) * innerH;

  const stratPath = curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(p.strategyEquity).toFixed(1)}`)
    .join(" ");
  const hodlPath = curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${xFor(i).toFixed(1)},${yFor(p.hodlEquity).toFixed(1)}`)
    .join(" ");
  const stratArea = `${stratPath} L${xFor(curve.length - 1).toFixed(1)},${(padT + innerH).toFixed(
    1
  )} L${xFor(0).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const baseLineY = yFor(initialCapital);
  const hoverPt = hoverIdx !== null ? curve[hoverIdx] : null;

  return (
    <div className="relative w-full">
      {hoverPt && (
        <div className="pointer-events-none absolute right-3 top-2 z-10 rounded-xl border border-amber-500/40 bg-[#070b14]/95 px-3 py-2 text-[11px] shadow-xl backdrop-blur">
          <div className="font-semibold text-slate-300">
            {new Date(hoverPt.ts).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · Spot $
            {hoverPt.price < 0.01 ? hoverPt.price.toFixed(6) : hoverPt.price.toFixed(2)}
          </div>
          <div className="mt-0.5 flex gap-3">
            <span className="text-amber-300">
              Strategy: <strong>${hoverPt.strategyEquity.toLocaleString("en-US", { maximumFractionDigits: 0 })}</strong>
            </span>
            <span className="text-cyan-300">
              Buy & Hold: <strong>${hoverPt.hodlEquity.toLocaleString("en-US", { maximumFractionDigits: 0 })}</strong>
            </span>
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-64 w-full select-none"
        onMouseLeave={() => setHoverIdx(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * width;
          const idx = Math.round(((relX - padL) / innerW) * (curve.length - 1));
          if (idx >= 0 && idx < curve.length) setHoverIdx(idx);
        }}
      >
        <defs>
          <linearGradient id="stratGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = minVal + t * span;
          const y = yFor(val);
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="rgba(51,65,85,0.45)"
                strokeDasharray="3 3"
              />
              <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px]">
                ${Math.round(val).toLocaleString("en-US")}
              </text>
            </g>
          );
        })}

        {/* Initial capital baseline */}
        {baseLineY >= padT && baseLineY <= padT + innerH && (
          <line
            x1={padL}
            y1={baseLineY}
            x2={width - padR}
            y2={baseLineY}
            stroke="rgba(148,163,184,0.4)"
            strokeDasharray="4 4"
          />
        )}

        {/* Buy & Hold line */}
        <path d={hodlPath} fill="none" stroke="#22d3ee" strokeWidth="1.8" strokeDasharray="5 3" opacity="0.85" />

        {/* Strategy fill + line */}
        <path d={stratArea} fill="url(#stratGrad)" />
        <path d={stratPath} fill="none" stroke="#fbbf24" strokeWidth="2.5" />

        {/* Hover crosshair */}
        {hoverIdx !== null && hoverPt && (
          <g>
            <line
              x1={xFor(hoverIdx)}
              y1={padT}
              x2={xFor(hoverIdx)}
              y2={padT + innerH}
              stroke="rgba(251,191,36,0.45)"
            />
            <circle cx={xFor(hoverIdx)} cy={yFor(hoverPt.strategyEquity)} r="4.5" fill="#fbbf24" stroke="#090d16" />
            <circle cx={xFor(hoverIdx)} cy={yFor(hoverPt.hodlEquity)} r="4" fill="#22d3ee" stroke="#090d16" />
          </g>
        )}

        {/* X-axis dates */}
        {[0, Math.floor(curve.length / 2), curve.length - 1].map((idx) => (
          <text
            key={idx}
            x={xFor(idx)}
            y={height - 6}
            textAnchor={idx === 0 ? "start" : idx === curve.length - 1 ? "end" : "middle"}
            className="fill-slate-400 text-[10px]"
          >
            {new Date(curve[idx].ts).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
          </text>
        ))}
      </svg>
    </div>
  );
}
