import type { CompareTickersResult, ExchangeId } from './types.js';
import type { DashboardData, HealthRow, HyperliquidBook, PerpRow } from './data.js';

export interface CrossExchangeSpreadSummary {
  symbol: string;
  venueCount: number;
  cheapestVenue: ExchangeId | null;
  richestVenue: ExchangeId | null;
  minMid: number | null;
  maxMid: number | null;
  crossSpreadBps: number;
  tightestSpreadVenue: ExchangeId | null;
  tightestSpreadBps: number | null;
}

export interface BookImbalanceSummary {
  coin: string;
  bidNotionalUsd: number;
  askNotionalUsd: number;
  imbalanceRatio: number;
  bias: 'bid-heavy' | 'ask-heavy' | 'balanced';
}

export interface FundingExtremesSummary {
  highestPositive: PerpRow | null;
  mostNegative: PerpRow | null;
  averageAprPercent: number | null;
  totalOpenInterestUsd: number;
  totalDayVolumeUsd: number;
}

export interface HealthSummary {
  okCount: number;
  totalCount: number;
  fastest: HealthRow | null;
  slowest: HealthRow | null;
  medianLatencyMs: number | null;
}

export interface JsonDashboardSnapshot {
  fetchedAt: string;
  durationMs: number;
  liveMids: Record<string, number>;
  ticks: number;
  prices: CompareTickersResult[];
  spreadSummaries: CrossExchangeSpreadSummary[];
  perps: PerpRow[];
  fundingSummary: FundingExtremesSummary;
  book: HyperliquidBook | null;
  bookImbalance: BookImbalanceSummary | null;
  wallet: DashboardData['wallet'];
  health: HealthRow[];
  healthSummary: HealthSummary;
  errors: string[];
}

function round(value: number, dp = 2): number {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
}

/** Summarises cross-exchange spread, cheapest/richest venues, and tightest book spread. */
export function summariseCrossExchangeSpread(result: CompareTickersResult): CrossExchangeSpreadSummary {
  const tickers = result.tickers;
  if (tickers.length === 0) {
    return {
      symbol: result.symbol,
      venueCount: 0,
      cheapestVenue: null,
      richestVenue: null,
      minMid: null,
      maxMid: null,
      crossSpreadBps: 0,
      tightestSpreadVenue: null,
      tightestSpreadBps: null,
    };
  }

  let cheapest = tickers[0];
  let richest = tickers[0];
  let tightest = tickers[0];
  for (let i = 1; i < tickers.length; i++) {
    const t = tickers[i];
    if (t.midPrice < cheapest.midPrice) cheapest = t;
    if (t.midPrice > richest.midPrice) richest = t;
    if (t.spreadBps < tightest.spreadBps) tightest = t;
  }

  const avgMid = (cheapest.midPrice + richest.midPrice) / 2;
  const crossSpreadBps = tickers.length > 1 && avgMid > 0
    ? round(((richest.midPrice - cheapest.midPrice) / avgMid) * 10_000, 3)
    : 0;

  return {
    symbol: result.symbol,
    venueCount: tickers.length,
    cheapestVenue: cheapest.exchange,
    richestVenue: richest.exchange,
    minMid: cheapest.midPrice,
    maxMid: richest.midPrice,
    crossSpreadBps,
    tightestSpreadVenue: tightest.exchange,
    tightestSpreadBps: round(tightest.spreadBps, 3),
  };
}

/** Computes top-of-book notional imbalance in [-1, 1] for a Hyperliquid L2 order book. */
export function computeBookImbalance(book: HyperliquidBook): BookImbalanceSummary {
  const bidNotionalUsd = round(book.bids.reduce((acc, l) => acc + l.price * l.size, 0), 2);
  const askNotionalUsd = round(book.asks.reduce((acc, l) => acc + l.price * l.size, 0), 2);
  const total = bidNotionalUsd + askNotionalUsd;
  const imbalanceRatio = total > 0 ? round((bidNotionalUsd - askNotionalUsd) / total, 4) : 0;
  const bias: BookImbalanceSummary['bias'] =
    imbalanceRatio >= 0.1 ? 'bid-heavy' : imbalanceRatio <= -0.1 ? 'ask-heavy' : 'balanced';

  return {
    coin: book.coin,
    bidNotionalUsd,
    askNotionalUsd,
    imbalanceRatio,
    bias,
  };
}

/** Ranks Hyperliquid perpetuals by funding extremes and totals open interest and 24h volume. */
export function rankFundingExtremes(perps: readonly PerpRow[]): FundingExtremesSummary {
  if (perps.length === 0) {
    return {
      highestPositive: null,
      mostNegative: null,
      averageAprPercent: null,
      totalOpenInterestUsd: 0,
      totalDayVolumeUsd: 0,
    };
  }

  let highestPositive: PerpRow | null = null;
  let mostNegative: PerpRow | null = null;
  let aprSum = 0;
  let totalOi = 0;
  let totalVol = 0;

  for (const row of perps) {
    aprSum += row.fundingAprPercent;
    totalOi += row.openInterestUsd;
    totalVol += row.dayVolumeUsd;
    if (row.fundingAprPercent > 0 && (!highestPositive || row.fundingAprPercent > highestPositive.fundingAprPercent)) {
      highestPositive = row;
    }
    if (row.fundingAprPercent < 0 && (!mostNegative || row.fundingAprPercent < mostNegative.fundingAprPercent)) {
      mostNegative = row;
    }
  }

  return {
    highestPositive,
    mostNegative,
    averageAprPercent: round(aprSum / perps.length, 4),
    totalOpenInterestUsd: round(totalOi, 2),
    totalDayVolumeUsd: round(totalVol, 2),
  };
}

/** Summarises exchange health counts plus fastest, slowest, and median latency. */
export function summariseHealth(rows: readonly HealthRow[]): HealthSummary {
  const healthy = rows
    .filter((r) => r.ok && r.latencyMs !== null)
    .sort((a, b) => (a.latencyMs as number) - (b.latencyMs as number));

  const mid = Math.floor(healthy.length / 2);
  const medianLatencyMs = healthy.length === 0
    ? null
    : healthy.length % 2 === 1
      ? (healthy[mid].latencyMs as number)
      : round(((healthy[mid - 1].latencyMs as number) + (healthy[mid].latencyMs as number)) / 2, 1);

  return {
    okCount: rows.filter((r) => r.ok).length,
    totalCount: rows.length,
    fastest: healthy[0] ?? null,
    slowest: healthy[healthy.length - 1] ?? null,
    medianLatencyMs,
  };
}

/** Builds a machine-readable JSON snapshot from a one-shot dashboard collection. */
export function buildJsonSnapshot(
  data: DashboardData,
  liveMids: Record<string, number>,
  ticks: number,
): JsonDashboardSnapshot {
  return {
    fetchedAt: data.fetchedAt.toISOString(),
    durationMs: data.durationMs,
    liveMids,
    ticks,
    prices: data.prices,
    spreadSummaries: data.prices.map((p) => summariseCrossExchangeSpread(p)),
    perps: data.perps,
    fundingSummary: rankFundingExtremes(data.perps),
    book: data.book,
    bookImbalance: data.book ? computeBookImbalance(data.book) : null,
    wallet: data.wallet,
    health: data.health,
    healthSummary: summariseHealth(data.health),
    errors: data.errors,
  };
}
