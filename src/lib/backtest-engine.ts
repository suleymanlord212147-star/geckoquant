export type StrategyType = "ema_cross" | "rsi_reversion" | "breakout";

export interface PricePoint {
  ts: number;
  price: number;
}

export interface BacktestTrade {
  entryTs: number;
  exitTs: number;
  entryPrice: number;
  exitPrice: number;
  pnlPct: number;
  pnlUsd: number;
  reason: "Signal" | "Stop-Loss" | "Take-Profit" | "End of Period";
}

export interface EquityPoint {
  ts: number;
  strategyEquity: number;
  hodlEquity: number;
  price: number;
}

export interface BacktestResult {
  strategy: StrategyType;
  initialCapital: number;
  finalEquity: number;
  totalReturnPct: number;
  buyHoldReturnPct: number;
  alphaPct: number;
  sharpeRatio: number;
  maxDrawdownPct: number;
  winRatePct: number;
  profitFactor: number;
  tradesCount: number;
  equityCurve: EquityPoint[];
  trades: BacktestTrade[];
}

function calcEmaSeries(prices: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  let prev = prices[0] ?? 0;
  for (let i = 0; i < prices.length; i++) {
    const val = i === 0 ? prices[i] : prices[i] * k + prev * (1 - k);
    out.push(val);
    prev = val;
  }
  return out;
}

function calcRsiSeries(prices: number[], period = 14): number[] {
  const rsis: number[] = new Array(prices.length).fill(50);
  if (prices.length <= period) return rsis;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = prices[i] - prices[i - 1];
    if (diff >= 0) gainSum += diff;
    else lossSum += -diff;
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  rsis[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < prices.length; i++) {
    const diff = prices[i] - prices[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    rsis[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return rsis;
}

export function runBacktest(
  points: PricePoint[],
  opts: {
    strategy: StrategyType;
    initialCapital: number;
    feeBps: number;
    stopLossPct: number;
    takeProfitPct: number;
  }
): BacktestResult {
  const { strategy, initialCapital, feeBps, stopLossPct, takeProfitPct } = opts;
  const prices = points.map((p) => p.price);
  const feeRate = Math.max(0, feeBps) / 10_000;

  const emaFast = calcEmaSeries(prices, 5);
  const emaSlow = calcEmaSeries(prices, 14);
  const rsi = calcRsiSeries(prices, 14);

  let cash = initialCapital;
  let units = 0;
  let entryPrice = 0;
  let entryTs = 0;
  let entryEquity = initialCapital;

  const firstPrice = prices[0] || 1;
  const equityCurve: EquityPoint[] = [];
  const trades: BacktestTrade[] = [];

  for (let i = 0; i < points.length; i++) {
    const { ts, price } = points[i];
    const hodlEquity = (initialCapital / firstPrice) * price;

    // Check stop-loss / take-profit while in position
    if (units > 0 && entryPrice > 0) {
      const movePct = ((price - entryPrice) / entryPrice) * 100;
      if (stopLossPct > 0 && movePct <= -stopLossPct) {
        const gross = units * price;
        cash = gross * (1 - feeRate);
        const pnlUsd = cash - entryEquity;
        trades.push({
          entryTs,
          exitTs: ts,
          entryPrice,
          exitPrice: price,
          pnlPct: (pnlUsd / entryEquity) * 100,
          pnlUsd,
          reason: "Stop-Loss",
        });
        units = 0;
      } else if (takeProfitPct > 0 && movePct >= takeProfitPct) {
        const gross = units * price;
        cash = gross * (1 - feeRate);
        const pnlUsd = cash - entryEquity;
        trades.push({
          entryTs,
          exitTs: ts,
          entryPrice,
          exitPrice: price,
          pnlPct: (pnlUsd / entryEquity) * 100,
          pnlUsd,
          reason: "Take-Profit",
        });
        units = 0;
      }
    }

    // Strategy entry / exit signal (strictly causal using bar i & i-1)
    if (i >= 14) {
      let wantLong = units > 0;
      if (strategy === "ema_cross") {
        if (emaFast[i - 1] <= emaSlow[i - 1] && emaFast[i] > emaSlow[i]) wantLong = true;
        else if (emaFast[i - 1] >= emaSlow[i - 1] && emaFast[i] < emaSlow[i]) wantLong = false;
      } else if (strategy === "rsi_reversion") {
        if (rsi[i] < 36) wantLong = true;
        else if (rsi[i] > 66) wantLong = false;
      } else if (strategy === "breakout") {
        const windowSlice = prices.slice(Math.max(0, i - 10), i);
        const high10 = Math.max(...windowSlice);
        const low10 = Math.min(...windowSlice);
        if (price > high10) wantLong = true;
        else if (price < (high10 + low10) / 2) wantLong = false;
      }

      if (wantLong && units === 0 && cash > 0) {
        entryEquity = cash;
        units = (cash * (1 - feeRate)) / price;
        cash = 0;
        entryPrice = price;
        entryTs = ts;
      } else if (!wantLong && units > 0) {
        const gross = units * price;
        cash = gross * (1 - feeRate);
        const pnlUsd = cash - entryEquity;
        trades.push({
          entryTs,
          exitTs: ts,
          entryPrice,
          exitPrice: price,
          pnlPct: (pnlUsd / entryEquity) * 100,
          pnlUsd,
          reason: "Signal",
        });
        units = 0;
      }
    }

    const strategyEquity = units > 0 ? units * price : cash;
    equityCurve.push({ ts, strategyEquity, hodlEquity, price });
  }

  // Close open position at final bar for accounting
  if (units > 0 && points.length > 0) {
    const last = points[points.length - 1];
    const gross = units * last.price;
    cash = gross * (1 - feeRate);
    const pnlUsd = cash - entryEquity;
    trades.push({
      entryTs,
      exitTs: last.ts,
      entryPrice,
      exitPrice: last.price,
      pnlPct: (pnlUsd / entryEquity) * 100,
      pnlUsd,
      reason: "End of Period",
    });
    units = 0;
    if (equityCurve.length > 0) {
      equityCurve[equityCurve.length - 1].strategyEquity = cash;
    }
  }

  const finalEquity = equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].strategyEquity : initialCapital;
  const lastHodl = equityCurve.length > 0 ? equityCurve[equityCurve.length - 1].hodlEquity : initialCapital;
  const totalReturnPct = ((finalEquity - initialCapital) / initialCapital) * 100;
  const buyHoldReturnPct = ((lastHodl - initialCapital) / initialCapital) * 100;

  // Max Drawdown
  let peak = initialCapital;
  let maxDrawdownPct = 0;
  const barReturns: number[] = [];
  for (let i = 0; i < equityCurve.length; i++) {
    const eq = equityCurve[i].strategyEquity;
    if (eq > peak) peak = eq;
    const dd = peak > 0 ? ((peak - eq) / peak) * 100 : 0;
    if (dd > maxDrawdownPct) maxDrawdownPct = dd;
    if (i > 0 && equityCurve[i - 1].strategyEquity > 0) {
      barReturns.push((eq - equityCurve[i - 1].strategyEquity) / equityCurve[i - 1].strategyEquity);
    }
  }

  // Annualized Sharpe approximation
  const avgRet = barReturns.length > 0 ? barReturns.reduce((a, b) => a + b, 0) / barReturns.length : 0;
  const variance =
    barReturns.length > 1
      ? barReturns.reduce((s, r) => s + (r - avgRet) ** 2, 0) / (barReturns.length - 1)
      : 0;
  const stdDev = Math.sqrt(variance);
  const sharpeRatio = stdDev > 0 ? (avgRet / stdDev) * Math.sqrt(365) : 0;

  const wins = trades.filter((t) => t.pnlUsd > 0);
  const losses = trades.filter((t) => t.pnlUsd <= 0);
  const grossWin = wins.reduce((s, t) => s + t.pnlUsd, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnlUsd, 0));

  return {
    strategy,
    initialCapital,
    finalEquity,
    totalReturnPct,
    buyHoldReturnPct,
    alphaPct: totalReturnPct - buyHoldReturnPct,
    sharpeRatio,
    maxDrawdownPct,
    winRatePct: trades.length > 0 ? (wins.length / trades.length) * 100 : 0,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 9.99 : 0,
    tradesCount: trades.length,
    equityCurve,
    trades: [...trades].reverse(),
  };
}
