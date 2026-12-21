import test from 'node:test';
import assert from 'node:assert/strict';
import {
  summariseCrossExchangeSpread,
  computeBookImbalance,
  rankFundingExtremes,
  summariseHealth,
  buildJsonSnapshot,
} from '../dist/analytics.js';
import { parseArgs, defaultOptions } from '../dist/args.js';
import { usd, compact, pct } from '../dist/format.js';
import { ValidationError, validateSymbols, validateExchangeIds, validateEvmAddress } from '../dist/validation.js';

test('summariseCrossExchangeSpread handles empty and multi-venue tickers', () => {
  const empty = summariseCrossExchangeSpread({ symbol: 'BTC', tickers: [], errors: [] });
  assert.equal(empty.venueCount, 0);
  assert.equal(empty.cheapestVenue, null);
  assert.equal(empty.crossSpreadBps, 0);

  const multi = summariseCrossExchangeSpread({
    symbol: 'BTC',
    tickers: [
      { exchange: 'binance', market: 'BTCUSDT', symbol: 'BTC', bestBid: 99990, bestAsk: 100010, midPrice: 100000, spreadBps: 2, latencyMs: 42 },
      { exchange: 'hyperliquid', market: 'BTC', symbol: 'BTC', bestBid: 100095, bestAsk: 100105, midPrice: 100100, spreadBps: 1, latencyMs: 31 },
      { exchange: 'okx', market: 'BTC-USDT', symbol: 'BTC', bestBid: 100040, bestAsk: 100060, midPrice: 100050, spreadBps: 2, latencyMs: 55 },
    ],
    errors: [],
  });
  assert.equal(multi.venueCount, 3);
  assert.equal(multi.cheapestVenue, 'binance');
  assert.equal(multi.richestVenue, 'hyperliquid');
  assert.equal(multi.tightestSpreadVenue, 'hyperliquid');
  assert.equal(multi.tightestSpreadBps, 1);
  assert.ok(multi.crossSpreadBps > 9.9 && multi.crossSpreadBps < 10.1);
});

test('computeBookImbalance classifies bid-heavy, ask-heavy, and balanced books', () => {
  const bidHeavy = computeBookImbalance({
    coin: 'BTC',
    bids: [{ price: 100_000, size: 3 }],
    asks: [{ price: 100_010, size: 1 }],
    spreadBps: 1,
  });
  assert.equal(bidHeavy.bias, 'bid-heavy');
  assert.ok(bidHeavy.imbalanceRatio > 0.45);

  const askHeavy = computeBookImbalance({
    coin: 'ETH',
    bids: [{ price: 3000, size: 1 }],
    asks: [{ price: 3001, size: 4 }],
    spreadBps: 3.3,
  });
  assert.equal(askHeavy.bias, 'ask-heavy');
  assert.ok(askHeavy.imbalanceRatio < -0.5);

  const balanced = computeBookImbalance({
    coin: 'SOL',
    bids: [{ price: 200, size: 10 }],
    asks: [{ price: 200.1, size: 10 }],
    spreadBps: 5,
  });
  assert.equal(balanced.bias, 'balanced');
});

test('rankFundingExtremes ranks positive and negative APR and sums OI and volume', () => {
  const summary = rankFundingExtremes([
    { coin: 'BTC', markPrice: 100000, oraclePrice: 100000, fundingRateHourly: 0.0001, fundingAprPercent: 87.6, openInterestUsd: 1_500_000_000, dayVolumeUsd: 4_000_000_000 },
    { coin: 'ETH', markPrice: 3000, oraclePrice: 3000, fundingRateHourly: -0.00005, fundingAprPercent: -43.8, openInterestUsd: 500_000_000, dayVolumeUsd: 1_200_000_000 },
    { coin: 'SOL', markPrice: 200, oraclePrice: 200, fundingRateHourly: 0.00002, fundingAprPercent: 17.52, openInterestUsd: 200_000_000, dayVolumeUsd: 600_000_000 },
  ]);
  assert.equal(summary.highestPositive?.coin, 'BTC');
  assert.equal(summary.mostNegative?.coin, 'ETH');
  assert.equal(summary.totalOpenInterestUsd, 2_200_000_000);
  assert.equal(summary.totalDayVolumeUsd, 5_800_000_000);
  assert.ok(summary.averageAprPercent !== null);
});

test('summariseHealth computes fastest, slowest, and median latency ignoring failures', () => {
  const h = summariseHealth([
    { exchange: 'hyperliquid', name: 'Hyperliquid', sdk: '@siebly/hyperliquid-api', ok: true, latencyMs: 40, error: null },
    { exchange: 'binance', name: 'Binance', sdk: 'binance', ok: true, latencyMs: 90, error: null },
    { exchange: 'okx', name: 'OKX', sdk: 'okx-api', ok: true, latencyMs: 60, error: null },
    { exchange: 'htx', name: 'HTX', sdk: '@siebly/htx-api', ok: false, latencyMs: null, error: 'timeout' },
  ]);
  assert.equal(h.okCount, 3);
  assert.equal(h.totalCount, 4);
  assert.equal(h.fastest?.exchange, 'hyperliquid');
  assert.equal(h.slowest?.exchange, 'binance');
  assert.equal(h.medianLatencyMs, 60);
});

test('buildJsonSnapshot serialises fetchedAt and includes analytics summaries', () => {
  const snap = buildJsonSnapshot(
    {
      fetchedAt: new Date('2026-12-21T20:00:00.000Z'),
      durationMs: 123,
      prices: [],
      perps: [],
      book: null,
      wallet: null,
      health: [],
      errors: [],
    },
    { BTC: 100000 },
    2,
  );
  assert.equal(snap.fetchedAt, '2026-12-21T20:00:00.000Z');
  assert.equal(snap.ticks, 2);
  assert.equal(snap.bookImbalance, null);
  assert.equal(snap.healthSummary.totalCount, 0);
});

test('parseArgs supports --json, inline flags, and rejects unknown flags', () => {
  const def = defaultOptions();
  assert.equal(def.json, false);

  const parsed = parseArgs(['--json', '--symbols=btc,eth,BTC', '--exchanges', 'hyperliquid,binance', '--hl-coin', 'eth', '--view', 'hyperliquid']);
  assert.equal(parsed.json, true);
  assert.deepEqual(parsed.symbols, ['BTC', 'ETH']);
  assert.deepEqual(parsed.exchanges, ['hyperliquid', 'binance']);
  assert.equal(parsed.hlCoin, 'ETH');
  assert.equal(parsed.view, 'hyperliquid');

  assert.throws(() => parseArgs(['--unknown-flag']), ValidationError);
});

test('validators and formatters behave deterministically', () => {
  assert.deepEqual(validateSymbols('btc,ETH,btc'), ['BTC', 'ETH']);
  assert.deepEqual(validateExchangeIds('Hyperliquid,okx,hyperliquid'), ['hyperliquid', 'okx']);
  assert.throws(() => validateEvmAddress('0x123'), ValidationError);
  assert.equal(usd(1234.56), '1,234.56');
  assert.equal(compact(2_500_000_000), '2.5bn');
  assert.equal(pct(12.345, 2), '+12.35%');
});
