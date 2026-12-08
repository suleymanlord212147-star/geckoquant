# GeckoQuant — Solana Quantitative Backtester, LP Risk & Paper Trading Terminal

Built for the **CoinGecko Long Tail Hackathon (Trading & Financial Markets with CoinGecko Data)**.

## Features
- **Causal Quantitative Backtester:** Backtest **EMA Crossover (5/14)**, **RSI Mean Reversion (14)**, and **10-Bar Momentum Breakout** on real CoinGecko historical price series (`30d`–`365d`) for Solana Majors, DeFi tokens, Meme coins, and Tokenized RWA (`PAXG`).
- **Realistic Execution & Risk Metrics:** Models fee + slippage (`bps`), Stop-Loss (`%`), and Take-Profit (`%`) to compute **Net Return**, **Alpha vs. Buy & Hold**, **Annualized Sharpe Ratio**, **Max Drawdown %**, **Win Rate**, **Profit Factor**, an interactive **Equity Curve SVG**, and **CSV trade-ledger export**.
- **Solana LP Impermanent Loss vs. Fee Yield Planner:** Pulls live Solana DEX pools via CoinGecko Onchain / GeckoTerminal and models 50/50 AMM Impermanent Loss against estimated fee APR across `-50%` to `+200%` price shocks.
- **Risk-Managed Position Sizer & Paper Trading Desk:** Calculates fixed-fractional position sizing from account risk % and tracks persistent paper positions (`localStorage`) marked to live CoinGecko spot prices.
- **Cross-App Suite Navigation:** Direct links to sibling suite apps [SolGuard](https://solguard-five.vercel.app/), [SolPulse](https://solpulse-beta.vercel.app/), and [GeckoScout AI](https://geckoscout.vercel.app/).

## Environment Variables
Copy `.env.example` to `.env.local`:
```env
COINGECKO_API_KEY=your_api_key_here
COINGECKO_API_TYPE=pro
```

## Run Locally
```bash
npm install
npm run dev
```

*Powered by CoinGecko API & GeckoTerminal.*

## Additional Quantitative Modules
- **Multi-Strategy Arena:** Simultaneously benchmarks `EMA Crossover (5/14)`, `RSI Mean Reversion (14)`, and `10-Bar Breakout` on the selected asset and lookback with identical fee/slippage (`bps`) and Stop-Loss rules, highlighting the `Top Sharpe` winner.
- **400-Path Monte Carlo Forward Risk Fan:** Bootstraps real backtest trade returns 24 trades forward to stress-test `P5` downside, `P50` median, `P95` upside equity, and `>30% DD Risk %`.
- **LP vs. HODL Payoff Curve SVG:** Visualizes net LP equity vs. pure HODL across `-50%` to `+200%` price shocks alongside estimated fee APR.
