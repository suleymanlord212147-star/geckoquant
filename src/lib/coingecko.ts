const PUBLIC_CG_BASE = "https://api.coingecko.com/api/v3";
const PRO_CG_BASE = "https://pro-api.coingecko.com/api/v3";
const GECKOTERMINAL_BASE = "https://api.geckoterminal.com/api/v2";

export interface QuantAsset {
  id: string;
  symbol: string;
  name: string;
  category: "Solana Major" | "Solana DeFi" | "Solana Meme" | "Tokenized RWA";
}

export const QUANT_ASSETS: QuantAsset[] = [
  { id: "solana", symbol: "SOL", name: "Solana", category: "Solana Major" },
  { id: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter", category: "Solana DeFi" },
  { id: "raydium", symbol: "RAY", name: "Raydium", category: "Solana DeFi" },
  { id: "pyth-network", symbol: "PYTH", name: "Pyth Network", category: "Solana DeFi" },
  { id: "bonk", symbol: "BONK", name: "Bonk", category: "Solana Meme" },
  { id: "dogwifcoin", symbol: "WIF", name: "dogwifhat", category: "Solana Meme" },
  { id: "pax-gold", symbol: "PAXG", name: "PAX Gold (RWA)", category: "Tokenized RWA" },
];

export function getCoinGeckoConfig(): { baseUrl: string; headers: Record<string, string>; isPro: boolean } {
  const key = process.env.COINGECKO_API_KEY?.trim() || "";
  const type = (process.env.COINGECKO_API_TYPE?.trim() || "pro").toLowerCase();
  if (!key) return { baseUrl: PUBLIC_CG_BASE, headers: {}, isPro: false };
  if (type === "pro") return { baseUrl: PRO_CG_BASE, headers: { "x-cg-pro-api-key": key }, isPro: true };
  return { baseUrl: PUBLIC_CG_BASE, headers: { "x-cg-demo-api-key": key }, isPro: false };
}

export async function fetchCoinGeckoJson<T>(path: string, revalidate = 30): Promise<{ data: T; source: string }> {
  const { baseUrl, headers } = getCoinGeckoConfig();
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { Accept: "application/json", ...headers },
    next: { revalidate },
  });
  if (res.ok) {
    return { data: (await res.json()) as T, source: `${baseUrl}${path}` };
  }
  if (baseUrl !== PUBLIC_CG_BASE) {
    const fb = await fetch(`${PUBLIC_CG_BASE}${path}`, {
      headers: { Accept: "application/json" },
      next: { revalidate },
    });
    if (fb.ok) return { data: (await fb.json()) as T, source: `${PUBLIC_CG_BASE}${path}` };
  }
  throw new Error(`CoinGecko HTTP ${res.status}`);
}

export async function fetchOnchainJson<T>(path: string, revalidate = 30): Promise<{ data: T; source: string }> {
  const { isPro, headers } = getCoinGeckoConfig();
  if (isPro) {
    try {
      const proRes = await fetch(`${PRO_CG_BASE}/onchain${path}`, {
        headers: { Accept: "application/json", ...headers },
        next: { revalidate },
      });
      if (proRes.ok) {
        return { data: (await proRes.json()) as T, source: `${PRO_CG_BASE}/onchain${path}` };
      }
    } catch {
      // Fallback below
    }
  }
  const res = await fetch(`${GECKOTERMINAL_BASE}${path}`, {
    headers: { Accept: "application/json;version=20230302" },
    next: { revalidate },
  });
  if (!res.ok) throw new Error(`GeckoTerminal HTTP ${res.status}`);
  return { data: (await res.json()) as T, source: `${GECKOTERMINAL_BASE}${path}` };
}
