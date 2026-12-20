import { RestClient } from '@siebly/hyperliquid-api';
import { compareTickers, EXCHANGE_DESCRIPTORS } from './exchanges.js';
import type { CompareTickersResult, ExchangeId } from './types.js';

export interface PerpRow {
  coin: string;
  markPrice: number;
  oraclePrice: number;
  fundingRateHourly: number;
  fundingAprPercent: number;
  openInterestUsd: number;
  dayVolumeUsd: number;
}

export interface BookRow {
  price: number;
  size: number;
}

export interface HyperliquidBook {
  coin: string;
  bids: BookRow[];
  asks: BookRow[];
  spreadBps: number | null;
}

export interface WalletPosition {
  coin: string;
  size: number;
  entryPx: number | null;
  positionValue: number;
  unrealizedPnl: number;
}

export interface WalletState {
  address: string;
  accountValue: number;
  totalNotional: number;
  withdrawable: number;
  positions: WalletPosition[];
}

export interface HealthRow {
  exchange: ExchangeId;
  name: string;
  sdk: string;
  ok: boolean;
  latencyMs: number | null;
  error: string | null;
}

export interface DashboardData {
  fetchedAt: Date;
  durationMs: number;
  prices: CompareTickersResult[];
  perps: PerpRow[];
  book: HyperliquidBook | null;
  wallet: WalletState | null;
  health: HealthRow[];
  errors: string[];
}

export interface FetchOptions {
  symbols: string[];
  hlCoin: string;
  wallet: string | null;
  bookLevels?: number;
  timeoutMs?: number;
}

const hl = new RestClient();

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function round(value: number, dp = 2): number {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
}

export async function fetchPerps(coins: readonly string[]): Promise<PerpRow[]> {
  const [meta, contexts] = await hl.getPerpAssetContexts();
  const wanted = new Set(coins);
  const rows: PerpRow[] = [];
  meta.universe.forEach((asset, i) => {
    const ctx = contexts[i];
    if (!ctx || !wanted.has(asset.name)) return;
    const markPrice = Number(ctx.markPx);
    const fundingRateHourly = Number(ctx.funding);
    rows.push({
      coin: asset.name,
      markPrice,
      oraclePrice: Number(ctx.oraclePx),
      fundingRateHourly,
      fundingAprPercent: round(fundingRateHourly * 24 * 365 * 100, 4),
      openInterestUsd: round(Number(ctx.openInterest) * markPrice),
      dayVolumeUsd: round(Number(ctx.dayNtlVlm)),
    });
  });
  return rows.sort((a, b) => coins.indexOf(a.coin) - coins.indexOf(b.coin));
}

export async function fetchBook(coin: string, levels = 8): Promise<HyperliquidBook> {
  const book = await hl.getOrderBook({ coin });
  if (!book?.levels) throw new Error('No L2 book for ' + coin);
  const [bids, asks] = book.levels;
  const map = (l: { px: string; sz: string }): BookRow => ({ price: Number(l.px), size: Number(l.sz) });
  const bestBid = Number(bids[0]?.px);
  const bestAsk = Number(asks[0]?.px);
  const spreadBps = bestBid > 0 && bestAsk > 0 ? round(((bestAsk - bestBid) / ((bestAsk + bestBid) / 2)) * 10_000, 3) : null;
  return { coin, bids: bids.slice(0, levels).map(map), asks: asks.slice(0, levels).map(map), spreadBps };
}

export async function fetchWallet(address: string): Promise<WalletState> {
  const summary = await hl.getPerpAccountSummary({ user: address });
  return {
    address,
    accountValue: Number(summary.marginSummary.accountValue),
    totalNotional: Number(summary.marginSummary.totalNtlPos),
    withdrawable: Number(summary.withdrawable),
    positions: summary.assetPositions.map(({ position }) => ({
      coin: position.coin,
      size: Number(position.szi),
      entryPx: position.entryPx ? Number(position.entryPx) : null,
      positionValue: Number(position.positionValue),
      unrealizedPnl: Number(position.unrealizedPnl),
    })),
  };
}

export function buildHealth(results: readonly CompareTickersResult[]): HealthRow[] {
  return EXCHANGE_DESCRIPTORS.map((d) => {
    const latencies: number[] = [];
    let error: string | null = null;
    for (const r of results) {
      const t = r.tickers.find((x) => x.exchange === d.id);
      if (t) latencies.push(t.latencyMs);
      const e = r.errors.find((x) => x.exchange === d.id);
      if (e && !error) error = r.symbol + ': ' + e.message;
    }
    const latencyMs = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
    return { exchange: d.id, name: d.name, sdk: d.sdk, ok: error === null && latencies.length > 0, latencyMs, error };
  });
}

export async function fetchDashboard(opts: FetchOptions): Promise<DashboardData> {
  const started = performance.now();
  const errors: string[] = [];
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const perpCoins = [...new Set([...opts.symbols, opts.hlCoin])];
  const [prices, perps, book, wallet] = await Promise.all([
    Promise.all(opts.symbols.map((s) => compareTickers(s, undefined, timeoutMs))),
    fetchPerps(perpCoins).catch((err: unknown) => { errors.push('hyperliquid perps: ' + message(err)); return []; }),
    fetchBook(opts.hlCoin, opts.bookLevels).catch((err: unknown) => { errors.push('hyperliquid l2: ' + message(err)); return null; }),
    opts.wallet
      ? fetchWallet(opts.wallet).catch((err: unknown) => { errors.push('hyperliquid wallet: ' + message(err)); return null; })
      : Promise.resolve(null),
  ]);
  for (const p of prices) for (const e of p.errors) errors.push(e.exchange + ' ' + p.symbol + ': ' + e.message);
  return { fetchedAt: new Date(), durationMs: Math.round(performance.now() - started), prices, perps, book, wallet, health: buildHealth(prices), errors };
}
