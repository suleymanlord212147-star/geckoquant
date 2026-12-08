"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, Calculator, GripHorizontal, HelpCircle, Layers, LineChart, Sliders, X } from "lucide-react";

export const QUANT_TOUR_KEY = "geckoquant_tour_seen_v1";

export const QUANT_TOUR_STEPS = [
  {
    targetId: "tour-quant-controls",
    placement: "below" as const,
    title: "1. Configure Strategy, Fees & Risk Rules",
    icon: Sliders,
    accent: "text-amber-400",
    body: "Pick any Solana asset or Tokenized RWA (PAXG), choose EMA Crossover, RSI Mean Reversion, or Breakout, and set realistic fee bps + Stop-Loss / Take-Profit guards.",
  },
  {
    targetId: "tour-quant-chart",
    placement: "below" as const,
    title: "2. Arena, Equity Curve & Monte Carlo Risk Fan",
    icon: LineChart,
    accent: "text-cyan-400",
    body: "Compare all 3 strategies head-to-head in the Multi-Strategy Arena, inspect Sharpe/Drawdown on the Equity Curve, check the 400-path Monte Carlo Risk Fan (P5/Median/P95), and export CSV.",
  },
  {
    targetId: "tour-quant-lp",
    placement: "below" as const,
    title: "3. LP Impermanent Loss & Payoff Curve",
    icon: Layers,
    accent: "text-emerald-400",
    body: "Test real Solana DEX pools across -50% to +200% price shocks with the live LP vs. HODL Payoff SVG curve to verify whether fee APR beats Impermanent Loss.",
  },
  {
    targetId: "tour-quant-paper",
    placement: "below" as const,
    title: "4. Position Sizing & Paper Trading Desk",
    icon: Calculator,
    accent: "text-violet-400",
    body: "Compute fixed-fractional position sizes from your account risk % and open persistent paper trades tracked against live CoinGecko spot prices.",
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function QuantGuideButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-white"
      title="Open 4-step draggable spotlight guide"
    >
      <HelpCircle className="h-3.5 w-3.5 text-amber-400" /> Guide
    </button>
  );
}

export default function QuantGuideModal({
  open,
  step,
  onClose,
  onStepChange,
}: {
  open: boolean;
  step: number;
  onClose: () => void;
  onStepChange: (next: number) => void;
}) {
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const measure = useCallback(() => {
    if (!open || typeof window === "undefined") return;
    const el = document.getElementById(QUANT_TOUR_STEPS[step].targetId);
    if (!el) {
      setRect(null);
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    setDragOffset({ x: 0, y: 0 });
    const t = setTimeout(measure, 100);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      setDragOffset({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
    };
    const onUp = () => setDragging(false);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [dragging, dragStart]);

  if (!open) return null;

  const current = QUANT_TOUR_STEPS[step];
  const Icon = current.icon;
  const pad = 8;

  const cardWidth = 370;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;

  let baseTop = Math.max(84, vh / 2 - 120);
  let baseLeft = Math.max(16, vw / 2 - cardWidth / 2);

  if (rect) {
    baseLeft = Math.min(Math.max(16, rect.left), vw - cardWidth - 16);
    baseTop = Math.min(vh - 240, rect.top + rect.height + 16);
    if (baseTop < 84) baseTop = 84;
  }

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-950/60" onClick={onClose} />

      {rect && (
        <div
          className="pointer-events-none fixed rounded-2xl border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.52)] transition-all duration-300"
          style={{
            top: Math.max(4, rect.top - pad),
            left: Math.max(4, rect.left - pad),
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
          }}
        />
      )}

      <div
        className="fixed z-10 w-[370px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-700 bg-[#0b1220] p-5 shadow-2xl"
        style={{
          top: baseTop + dragOffset.y,
          left: baseLeft + dragOffset.x,
        }}
      >
        <div
          onMouseDown={(e) => {
            setDragging(true);
            setDragStart({ x: e.clientX - dragOffset.x, y: e.clientY - dragOffset.y });
          }}
          className="mb-2 flex cursor-move items-center justify-between gap-2 border-b border-slate-800/80 pb-2 text-[11px] text-slate-400 select-none"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-amber-400">
            <GripHorizontal className="h-3.5 w-3.5 text-slate-500" />
            Step {step + 1} / {QUANT_TOUR_STEPS.length} (Drag me)
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900">
            <Icon className={`h-5 w-5 ${current.accent}`} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">{current.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">{current.body}</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <div className="flex gap-1.5">
            {QUANT_TOUR_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onStepChange(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? "w-5 bg-amber-400" : "w-2 bg-slate-700 hover:bg-slate-600"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              Skip
            </button>
            {step < QUANT_TOUR_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => onStepChange(step + 1)}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
